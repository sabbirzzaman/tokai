import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DayV2 } from "../../src/lib/payload";
import { createHistoryAggregator, mergeHistory } from "./history";

// Made-up entries shaped like real ~/.claude/history.jsonl lines (verified 2026-12-26).
const entry = (iso: string, display: string, sessionId = "s1") => ({
  display,
  pastedContents: {},
  timestamp: Date.parse(iso),
  project: "/home/someone/code/tokai-web",
  sessionId,
});

const day = (d: string, over: Partial<DayV2> = {}): DayV2 => ({
  d,
  prompts: 0,
  sessions: 1,
  in: 0,
  out: 0,
  cw: 0,
  cr: 0,
  models: {},
  projects: {},
  h: Array(24).fill(0),
  ...over,
});

describe("createHistoryAggregator", () => {
  it("counts prompts per day, hour, project and session, and returns no text", () => {
    const agg = createHistoryAggregator({ timeZone: "Asia/Dhaka" }); // UTC+6
    agg.add(entry("2026-05-01T09:00:00Z", "a secret sentence"));
    agg.add(entry("2026-05-01T20:00:00Z", "after midnight in Dhaka", "s2"));
    const days = agg.result();
    assert.deepEqual(
      days.map((x) => [x.d, x.prompts, x.sessions]),
      [
        ["2026-05-01", 1, 1],
        ["2026-05-02", 1, 1],
      ],
    );
    assert.equal(days[0].h[15], 1);
    assert.deepEqual(days[0].projects, { "tokai-web": 1 });
    assert.ok(!JSON.stringify(days).includes("secret"));
  });

  it("skips commands and shell mode but keeps prompts that start with a path", () => {
    const agg = createHistoryAggregator({ timeZone: "UTC" });
    for (const text of ["/clear", "/model opus", "/my-plugin:do it", "! ls", "  "]) {
      agg.add(entry("2026-05-01T09:00:00Z", text));
    }
    agg.add(entry("2026-05-01T09:00:00Z", "/home/me/a.ts is broken"));
    agg.add(null);
    agg.add({ display: "no time" });
    assert.equal(agg.result()[0].prompts, 1);
  });
});

describe("mergeHistory", () => {
  const models = { "claude-opus-5-6": { n: 1, in: 1, out: 1, cw5: 0, cw1: 0, cr: 0 } };

  it("fills in days the logs no longer have", () => {
    const out = mergeHistory(
      [day("2026-12-02", { prompts: 4 })],
      [day("2026-05-01", { prompts: 2 })],
    );
    assert.deepEqual(
      out.map((x) => [x.d, x.prompts]),
      [
        ["2026-05-01", 2],
        ["2026-12-02", 4],
      ],
    );
  });

  it("takes the larger prompt count, never the sum, and keeps the log's tokens", () => {
    const [a, b] = mergeHistory(
      [
        day("2026-12-01", { prompts: 7, out: 9, models }),
        day("2026-12-02", { prompts: 5, out: 9, models }),
      ],
      [day("2026-12-01", { prompts: 6 }), day("2026-12-02", { prompts: 6 })],
    );
    assert.equal(a.prompts, 7);
    assert.equal(b.prompts, 6);
    assert.equal(b.out, 9);
    assert.deepEqual(b.models, models);
    assert.equal(b.partial, undefined);
  });

  it("marks a day partial when its logs are mostly gone", () => {
    const [a] = mergeHistory(
      [day("2026-10-14", { prompts: 1, out: 9, models })],
      [day("2026-10-14", { prompts: 11 })],
    );
    assert.equal(a.prompts, 11);
    assert.equal(a.partial, true);
  });
});
