import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import type { DayV2 } from "../../src/lib/payload";
import { clearSaved, home, mergeDays, readState, saveDays, savedDays, updateState } from "./saved";

// Everything below writes to a new temporary folder, never to the real ~/.tokai.
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "tokai-"));
process.env.HOME = temp;
process.env.USERPROFILE = temp;
assert.equal(home(), path.join(temp, ".tokai"));

const day = (d: string, prompts: number, out = 0, over: Partial<DayV2> = {}): DayV2 => ({
  d,
  prompts,
  sessions: 1,
  in: 0,
  out,
  cw: 0,
  cr: 0,
  models: out ? { "claude-opus-5-6": { n: 1, in: 0, out, cw5: 0, cw1: 0, cr: 0 } } : {},
  projects: {},
  h: Array(24).fill(0),
  ...over,
});

describe("mergeDays", () => {
  it("keeps a day's tokens after its logs are deleted", () => {
    const [x] = mergeDays([day("2026-12-01", 10, 500)], [day("2026-12-01", 10)]);
    assert.equal(x.out, 500);
    assert.equal(x.models["claude-opus-5-6"].out, 500);
  });

  it("updates a day that has grown, and never adds the two together", () => {
    const [x] = mergeDays([day("2026-12-01", 4, 200)], [day("2026-12-01", 10, 500)]);
    assert.deepEqual([x.prompts, x.out], [10, 500]);
  });

  it("prefers a full day over leftovers, in either order", () => {
    const left = day("2026-12-01", 10, 50, { partial: true });
    const full = day("2026-12-01", 9, 500);
    for (const [x] of [mergeDays([left], [full]), mergeDays([full], [left])]) {
      assert.deepEqual([x.prompts, x.out, x.partial], [10, 500, undefined]);
    }
  });

  it("keeps days only one side has, in order", () => {
    const days = mergeDays([day("2026-12-03", 1)], [day("2026-12-01", 1), day("2026-12-05", 1)]);
    assert.deepEqual(
      days.map((x) => x.d),
      ["2026-12-01", "2026-12-03", "2026-12-05"],
    );
  });
});

describe("~/.tokai", () => {
  it("saves days for this user only, and keeps them when tracking stops", () => {
    saveDays("claude-code", [day("2026-12-01", 3, 100)]);
    saveDays("claude-code", [day("2026-12-02", 5, 200)]);
    updateState({ counted: 1, tracking: { since: 1, version: "0", node: "node" } });
    assert.equal(savedDays("claude-code").length, 2);
    assert.equal(fs.statSync(path.join(home(), "days.json")).mode & 0o077, 0);

    clearSaved(false);
    assert.equal(readState().tracking, undefined);
    assert.equal(savedDays("claude-code").length, 2);
  });

  it("never overwrites saved days it can't read", () => {
    const file = path.join(home(), "days.json");
    fs.writeFileSync(file, '{"version":1,"tools":');
    assert.throws(() => saveDays("claude-code", [day("2026-12-03", 1)]), /Can't read/);
    assert.equal(fs.readFileSync(file, "utf8"), '{"version":1,"tools":');
    fs.writeFileSync(file, '{"version":2,"tools":{}}');
    assert.throws(() => saveDays("claude-code", [day("2026-12-03", 1)]), /newer version/);
  });

  it("deletes only its own files", () => {
    const other = path.join(home(), "notes.txt");
    fs.writeFileSync(other, "not ours");
    clearSaved(true);
    assert.deepEqual(fs.readdirSync(home()), ["notes.txt"]);
  });
});
