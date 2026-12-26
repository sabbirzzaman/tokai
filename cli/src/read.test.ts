import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { readClaudeCode } from "./read";

// Made-up log lines in the shape claude-code.ts was verified against.
const reply = (iso: string, id: string, out: number) =>
  JSON.stringify({
    type: "assistant",
    timestamp: iso,
    requestId: `r-${id}`,
    message: { id, model: "claude-opus-5-6", usage: { input_tokens: 1, output_tokens: out } },
  }) + "\n";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "tokai-"));
process.env.HOME = temp;
process.env.USERPROFILE = temp;
const project = path.join(temp, ".claude", "projects", "p");
fs.mkdirSync(project, { recursive: true });
const write = (name: string, text: string, changed: string) => {
  fs.writeFileSync(path.join(project, name), text);
  fs.utimesSync(path.join(project, name), new Date(changed), new Date(changed));
};
write("old.jsonl", reply("2026-12-01T10:00:00Z", "a", 10), "2026-12-01T10:00:00Z");
// One long session: an old day, and the day before the last count.
write(
  "long.jsonl",
  reply("2026-12-02T10:00:00Z", "b", 20) + reply("2026-12-19T10:00:00Z", "c", 30),
  "2026-12-19T10:00:00Z",
);
write("new.jsonl", reply("2026-12-20T10:00:00Z", "d", 40), "2026-12-20T10:00:00Z");

describe("readClaudeCode", () => {
  it("reads every day without a last count", async () => {
    const { days } = await readClaudeCode({ tz: "UTC" });
    assert.deepEqual(
      days.map((x) => [x.d, x.out]),
      [
        ["2026-12-01", 10],
        ["2026-12-02", 20],
        ["2026-12-19", 30],
        ["2026-12-20", 40],
      ],
    );
  });

  it("returns only complete days since the day before the last count", async () => {
    const since = Date.parse("2026-12-20T12:00:00Z");
    for (const tz of ["UTC", "Asia/Dhaka", "Pacific/Honolulu"]) {
      const all = (await readClaudeCode({ tz })).days;
      const { found, days } = await readClaudeCode({ tz, since });
      assert.ok(found);
      assert.deepEqual(days, all.slice(-2), tz);
    }
  });

  it("says it found logs even when none of them changed", async () => {
    const since = Date.parse("2027-02-01T00:00:00Z");
    const { found, days } = await readClaudeCode({ tz: "UTC", since });
    assert.deepEqual([found, days], [true, []]);
  });
});
