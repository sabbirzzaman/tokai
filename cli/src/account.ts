import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import type { DayV2 } from "../../src/lib/payload";
import { readState, restoreDays, savedTools, updateState, type Tool } from "./saved";

/**
 * Sends this computer's daily totals to the person's TokAi account, if they
 * connected it with `tokai login`. The computer has its own random key, kept in
 * ~/.tokai. It opens nothing but this computer's own totals, and the account
 * only knows its hash.
 */

const BATCH = 200;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export const REMOVED =
  "This computer was removed from your account, so nothing is sent. To add it: npx tokai-cli login";

/** Something people can act on, unlike a bug. */
export class SyncError extends Error {}

async function request(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new SyncError(`Couldn't reach ${new URL(url).host}. Check your connection.`);
  }
}

/** Keys must not travel unprotected, except to a site on this same computer. */
export function isSafeUrl(url: unknown): url is string {
  if (typeof url !== "string" || !URL.canParse(url)) return false;
  const { protocol, hostname } = new URL(url);
  if (protocol === "https:") return true;
  return protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
}

type Rpc = <T>(name: string, args: Record<string, unknown>) => Promise<T>;

/** The site says where its accounts live, so a published CLI never goes stale. */
async function connect(site: string): Promise<Rpc> {
  if (!isSafeUrl(site)) throw new SyncError(`${site} isn't an https address.`);
  const response = await request(`${site}/cli.json`);
  if (response.status === 404) throw new SyncError(`${site} doesn't have accounts.`);
  const config = (await response.json().catch(() => null)) as { url?: unknown; key?: unknown };
  if (!response.ok || !isSafeUrl(config?.url) || typeof config.key !== "string") {
    throw new SyncError(`${site} didn't answer as expected. Try again later.`);
  }
  const { url, key } = config;
  return async (name, args) => {
    const answer = await request(`${url}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { apikey: key, "content-type": "application/json" },
      body: JSON.stringify(args),
      redirect: "error", // The key goes to this address and nowhere else.
    });
    if (!answer.ok) {
      const { message } = (await answer.json().catch(() => ({}))) as { message?: string };
      throw new SyncError(`Your account didn't accept that: ${message ?? answer.status}`);
    }
    const text = await answer.text();
    return text ? JSON.parse(text) : null;
  };
}

function hardwareId(): string | null {
  const run = (command: string, args: string[]) =>
    spawnSync(command, args, { encoding: "utf8", windowsHide: true }).stdout ?? "";
  if (process.platform === "darwin") {
    const out = run("ioreg", ["-rd1", "-c", "IOPlatformExpertDevice"]);
    return /"IOPlatformUUID" = "([^"]+)"/.exec(out)?.[1] ?? null;
  }
  if (process.platform === "win32") {
    const key = "HKLM\\SOFTWARE\\Microsoft\\Cryptography";
    const out = run("reg", ["query", key, "/v", "MachineGuid", "/reg:64"]);
    return /MachineGuid\s+REG_SZ\s+(\S+)/.exec(out)?.[1] ?? null;
  }
  try {
    return fs.readFileSync("/etc/machine-id", "utf8").trim() || null;
  } catch {
    return null;
  }
}

/**
 * The same value every time on one computer, so connecting it again can't count
 * it twice, even after ~/.tokai is deleted. Scrambled, so it says nothing about
 * the hardware. Saved, because some containers have no ID of their own.
 */
function machine(): string {
  const saved = readState().machine;
  if (saved) return saved;
  const id = hardwareId() ?? randomBytes(32).toString("hex");
  const value = sha256(`tokai:${id}:${os.userInfo().username}`);
  updateState({ machine: value });
  return value;
}

const computerName = () =>
  os
    .hostname()
    .replace(/\.(local|lan|home)$/i, "")
    .replace(/\p{Cc}/gu, "")
    .slice(0, 64) || "My computer";

export type Request = {
  /** The page where the person approves this computer. */
  url: string;
  /** Shown here and on that page, to compare. */
  code: string;
  /** Resolves once it's approved, or to null after ten minutes. */
  approved: Promise<{ name: string; account?: string } | null>;
};

type Computer = { name: string; folders: boolean; account?: string | null };

/** Asks to connect this computer. The link holds the hash of the key, never the key. */
export async function requestLink(site: string): Promise<Request> {
  const rpc = await connect(site);
  const key = randomBytes(32).toString("base64url");
  const hash = sha256(key);
  const params = new URLSearchParams({ k: hash, m: machine(), n: computerName() });

  const wait = async () => {
    for (const end = Date.now() + 10 * 60_000; Date.now() < end;) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      // One lost request shouldn't end the wait.
      const computer = await rpc<Computer | null>("computer_check", { key }).catch(() => null);
      if (!computer) continue;
      const { name } = computer;
      const account = computer.account?.replace(/[^\w-]/g, "") || undefined;
      updateState({ link: { site, key, name, account }, sync: undefined });
      return { name, account };
    }
    return null;
  };
  return {
    url: `${site}/link#${params}`,
    code: `${hash.slice(0, 4)}-${hash.slice(4, 8)}`.toUpperCase(),
    approved: wait(),
  };
}

/** Brings back days the account has from this computer, such as after a reinstall. */
export async function restore(tools: Tool[]) {
  const { link } = readState();
  if (!link) return;
  const rpc = await connect(link.site);
  for (const tool of tools) {
    restoreDays(tool, (await rpc<DayV2[] | null>("computer_days", { key: link.key, tool })) ?? []);
  }
}

/** False when this computer was removed from the account. */
async function send(): Promise<boolean> {
  const { link } = readState();
  if (!link) return false;
  const rpc = await connect(link.site);
  const { key } = link;
  // Ask first: with folder names off, they shouldn't even leave this computer.
  let computer = await rpc<Computer | null>("computer_check", { key });
  for (const [tool, days] of savedTools()) {
    for (let i = 0; computer && i < days.length; i += BATCH) {
      const { folders } = computer;
      const batch = days.slice(i, i + BATCH);
      computer = await rpc<Computer | null>("computer_sync", {
        key,
        tool,
        days: folders ? batch : batch.map((x) => ({ ...x, projects: {} })),
      });
    }
  }
  if (computer) updateState({ link: { ...link, name: computer.name } });
  return computer !== null;
}

export type SyncResult = "off" | "synced" | "removed" | { error: string };

/** Sends the saved days. Sending them again changes nothing, so it's always safe. */
export async function sync(): Promise<SyncResult> {
  if (!readState().link) return "off";
  const at = Date.now();
  try {
    if (await send()) {
      updateState({ sync: { at, ok: at } });
      return "synced";
    }
    updateState({ link: undefined, sync: { at, error: REMOVED } });
    return "removed";
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    updateState({ sync: { at, ok: readState().sync?.ok, error } });
    return { error };
  }
}

/** Forgets the key here and in the account. False if the account wasn't reached. */
export async function unlink(): Promise<boolean> {
  const { link } = readState();
  if (!link) return true;
  let reached = true;
  try {
    const rpc = await connect(link.site);
    await rpc("computer_unlink", { key: link.key });
  } catch {
    reached = false;
  }
  updateState({ link: undefined, sync: undefined });
  return reached;
}
