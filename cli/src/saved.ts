import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DayV2, PayloadV2 } from "../../src/lib/payload";
import { totalTokens } from "../../src/lib/pricing";

/**
 * What `tokai track` keeps in ~/.tokai: the same daily totals the site gets,
 * nothing else. Coding agents delete old logs, so for older days this can be
 * the only copy. Never drop a day, and never overwrite a file we can't read.
 */

export type Tool = PayloadV2["tool"];
type Saved = { version: 1; tools: Partial<Record<Tool, DayV2[]>> };

export type State = {
  /** When logs were last read in full or in part without an error. */
  counted?: number;
  /** The last run started by the computer's scheduler. */
  background?: { at: number; error?: string };
  /** Set while tracking is on. */
  tracking?: {
    since: number;
    version: string;
    /** The Node.js the scheduler starts. */
    node: string;
    /** CLAUDE_CONFIG_DIR when tracking was set up. Schedulers don't pass it on. */
    configDir?: string;
  };
  /** The account this computer sends its totals to. `key` is a secret. */
  link?: { site: string; key: string; name: string; account?: string };
  /** The last try to send them, and the last one that worked. */
  sync?: { at: number; ok?: number; error?: string };
  /** This computer's scrambled ID. */
  machine?: string;
};

export const home = () => path.join(os.homedir(), ".tokai");
export const scriptPath = () => path.join(home(), "tokai.mjs");
const daysPath = () => path.join(home(), "days.json");
const statePath = () => path.join(home(), "state.json");

/** Writes next to the file, then swaps, so a crash can't leave half a file. */
export function writeSafely(file: string, text: string | Buffer) {
  fs.mkdirSync(home(), { recursive: true, mode: 0o700 });
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, text, { mode: 0o600 });
  fs.renameSync(temp, file);
}

function readJson(file: string): unknown {
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw err;
  }
  return JSON.parse(text);
}

function readSaved(): Saved {
  let data: unknown;
  try {
    data = readJson(daysPath());
  } catch (err) {
    throw new Error(`Can't read ${daysPath()}: ${err instanceof Error ? err.message : err}`);
  }
  if (data === undefined) return { version: 1, tools: {} };
  const saved = data as Partial<Saved> | null;
  if (saved?.version !== 1 || typeof saved.tools !== "object" || !saved.tools) {
    throw new Error(`${daysPath()} is from a newer version. Run npx tokai-cli@latest.`);
  }
  return saved as Saved;
}

export const savedDays = (tool: Tool): DayV2[] => readSaved().tools[tool] ?? [];

export const savedTools = () => Object.entries(readSaved().tools) as [Tool, DayV2[]][];

export function readState(): State {
  try {
    return (readJson(statePath()) as State | undefined) ?? {};
  } catch {
    return {}; // Only times and settings: a fresh one costs a full count.
  }
}

export function updateState(change: Partial<State>) {
  writeSafely(statePath(), JSON.stringify({ ...readState(), ...change }, null, 2) + "\n");
}

const tokens = (x: DayV2) => Object.values(x.models).reduce((sum, u) => sum + totalTokens(u), 0);
/** Full logs beat leftovers, and leftovers beat none. */
const rank = (x: DayV2) => (tokens(x) === 0 ? 0 : x.partial ? 1 : 2);

/** One day counted twice. The same rule as the site's src/lib/merge.ts: never a sum. */
export function mergeDay(old: DayV2, next: DayV2): DayV2 {
  const better = rank(old) - rank(next) || tokens(old) - tokens(next);
  const t = better > 0 ? old : next;
  const p = old.prompts > next.prompts ? old : next;
  const day: DayV2 = { ...p, in: t.in, out: t.out, cw: t.cw, cr: t.cr, models: t.models };
  if (t.partial) day.partial = true;
  else delete day.partial;
  return day;
}

export function mergeDays(old: DayV2[], next: DayV2[]): DayV2[] {
  const days = new Map(old.map((x) => [x.d, x]));
  for (const x of next) {
    const before = days.get(x.d);
    days.set(x.d, before ? mergeDay(before, x) : x);
  }
  return [...days.values()].sort((a, b) => a.d.localeCompare(b.d));
}

/** Adds a new count to the saved days and returns all of them. */
export const saveDays = (tool: Tool, next: DayV2[]) =>
  rewrite(tool, (saved) => mergeDays(saved, next));

/** Adds an older copy: where the two are equally good, the saved day stays. */
export const restoreDays = (tool: Tool, older: DayV2[]) =>
  rewrite(tool, (saved) => mergeDays(older, saved));

function rewrite(tool: Tool, change: (saved: DayV2[]) => DayV2[]): DayV2[] {
  const saved = readSaved();
  const days = change(saved.tools[tool] ?? []);
  writeSafely(
    daysPath(),
    JSON.stringify({ version: 1, tools: { ...saved.tools, [tool]: days } }) + "\n",
  );
  return days;
}

/**
 * Turns tracking off. The saved days stay unless `everything` is set. Only our
 * own files are deleted, by name, and the folder only if nothing else is in it.
 */
export function clearSaved(everything: boolean) {
  fs.rmSync(scriptPath(), { force: true });
  if (!everything) {
    if (fs.existsSync(statePath())) updateState({ tracking: undefined, background: undefined });
    return;
  }
  fs.rmSync(statePath(), { force: true });
  fs.rmSync(daysPath(), { force: true });
  try {
    fs.rmdirSync(home());
  } catch {
    // Not there, or it holds something that isn't ours.
  }
}
