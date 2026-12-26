import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import type { DayV2 } from "../../src/lib/payload";
import { isSafeUrl, restore, sync, unlink } from "./account";
import { home, readState, saveDays, savedDays, updateState } from "./saved";

// Everything below writes to a new temporary folder, never to the real ~/.tokai.
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "tokai-"));
process.env.HOME = temp;
process.env.USERPROFILE = temp;
assert.equal(home(), path.join(temp, ".tokai"));

const day = (d: string, prompts: number): DayV2 => ({
  d,
  prompts,
  sessions: 1,
  in: 0,
  out: 0,
  cw: 0,
  cr: 0,
  models: {},
  projects: { secret: prompts },
  h: Array(24).fill(0),
});

// A stand-in for the site and its database.
type Call = { name: string; args: { key: string; days?: DayV2[] } };
const calls: Call[] = [];
let answer: (call: Call) => unknown;
let site = "";
const server = http.createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  res.setHeader("content-type", "application/json");
  if (req.url === "/cli.json") return res.end(JSON.stringify({ url: site, key: "public" }));
  const call = { name: req.url!.split("/").pop()!, args: JSON.parse(body) } as Call;
  calls.push(call);
  const value = answer(call);
  if (value === "fail") res.statusCode = 400;
  res.end(JSON.stringify(value === "fail" ? { message: "no" } : value));
});

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  site = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  saveDays("claude-code", [day("2026-12-01", 5), day("2026-12-02", 7)]);
});
after(() => server.close());
beforeEach(() => {
  calls.length = 0;
  updateState({ link: { site, key: "k", name: "old" }, sync: undefined });
});

const sent = () => calls.filter((c) => c.name === "computer_sync").flatMap((c) => c.args.days!);

describe("sync", () => {
  it("does nothing without an account", async () => {
    updateState({ link: undefined });
    assert.equal(await sync(), "off");
    assert.equal(calls.length, 0);
  });

  it("sends the saved days", async () => {
    answer = () => ({ name: "new", folders: true });
    assert.equal(await sync(), "synced");
    assert.deepEqual(sent(), savedDays("claude-code"));
    assert.equal(readState().link?.name, "new");
    assert.ok(readState().sync?.ok);
  });

  it("keeps folder names on this computer when they're turned off", async () => {
    answer = () => ({ name: "new", folders: false });
    await sync();
    assert.equal(sent().length, 2);
    assert.ok(!JSON.stringify(calls).includes("secret"));
  });

  it("stops when the computer was removed from the account", async () => {
    answer = () => null;
    assert.equal(await sync(), "removed");
    assert.equal(sent().length, 0);
    assert.equal(readState().link, undefined);
    assert.match(readState().sync?.error ?? "", /was removed/); // For tokai status.
  });

  it("stays connected when it fails, and says why", async () => {
    answer = () => "fail";
    assert.deepEqual(await sync(), { error: "Your account didn't accept that: no" });
    assert.ok(readState().link);
    assert.ok(readState().sync?.error);
  });
});

describe("restore", () => {
  it("brings back missing days and keeps the ones that are here", async () => {
    answer = () => [day("2026-11-30", 3), { ...day("2026-12-01", 5), projects: {} }];
    await restore(["claude-code"]);
    const days = savedDays("claude-code");
    assert.deepEqual(
      days.map((x) => x.d),
      ["2026-11-30", "2026-12-01", "2026-12-02"],
    );
    assert.deepEqual(days[1].projects, { secret: 5 });
  });
});

describe("unlink", () => {
  it("forgets the key even when the account can't be reached", async () => {
    updateState({ link: { site: "http://127.0.0.1:1", key: "k", name: "x" } });
    assert.equal(await unlink(), false);
    assert.equal(readState().link, undefined);
  });
});

it("only sends keys over https, or to this computer", () => {
  assert.ok(isSafeUrl("https://example.com"));
  assert.ok(isSafeUrl("http://localhost:3000"));
  for (const bad of [
    "http://example.com",
    "http://localhost.example.com",
    "file:///x",
    "x",
    null,
  ]) {
    assert.equal(isSafeUrl(bad), false, String(bad));
  }
});
