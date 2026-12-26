import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseAgentJson, parseAgentPaste } from "./agent-import";
import { periodValue, planVerdict } from "./value";

const dayV2 = {
  d: "2026-11-01",
  prompts: 3,
  sessions: 1,
  in: 0,
  out: 1_000_000,
  cw: 0,
  cr: 0,
  models: { "claude-opus-5-5": { n: 4, in: 0, out: 1_000_000, cw5: 0, cw1: 0, cr: 0 } },
  projects: { "tokai-web": 3 },
  h: Array(24).fill(0),
};

describe("parseAgentJson", () => {
  it("accepts v2 and keeps per-model usage", () => {
    const r = parseAgentJson({ tokai: 2, tool: "claude-code", via: "cli 0.1.0", days: [dayV2] });
    assert.ok(r.ok);
    const [rec] = r.value.records;
    assert.deepEqual(rec.models, { "claude-opus-5-5": 4 });
    assert.equal(rec.usage?.["claude-opus-5-5"].out, 1_000_000);
    assert.equal(r.value.summary.value, 20); // 1M output tokens on Opus 5.5
  });

  it("still accepts v1 blocks, without a price", () => {
    const r = parseAgentPaste(
      '```json\n{"tokai":1,"tool":"claude-code","days":[{"d":"2026-11-01","prompts":1,"sessions":1,"in":1,"out":1,"cache":1}]}\n```',
    );
    assert.ok(r.ok);
    assert.equal(r.value.records[0].usage, undefined);
    assert.equal(r.value.summary.value, null);
  });

  it("rejects anything that could carry content", () => {
    const extraField = parseAgentJson({
      tokai: 2,
      tool: "claude-code",
      days: [{ ...dayV2, note: "hello" }],
    });
    assert.equal(extraField.ok, false);

    const sentenceAsProject = parseAgentJson({
      tokai: 2,
      tool: "claude-code",
      days: [{ ...dayV2, projects: { 'rm -rf /; echo "secret"\nline two': 1 } }],
    });
    assert.equal(sentenceAsProject.ok, false);

    const extraModelField = parseAgentJson({
      tokai: 2,
      tool: "claude-code",
      days: [
        { ...dayV2, models: { m: { n: 1, in: 0, out: 0, cw5: 0, cw1: 0, cr: 0, text: "hi" } } },
      ],
    });
    assert.equal(extraModelField.ok, false);
  });

  it("keeps the later copy when a day repeats", () => {
    const r = parseAgentJson({
      tokai: 2,
      tool: "claude-code",
      days: [dayV2, { ...dayV2, prompts: 9 }],
    });
    assert.ok(r.ok);
    assert.equal(r.value.records.length, 1);
    assert.equal(r.value.records[0].prompts, 9);
  });
});

describe("planVerdict", () => {
  it("compares API value with the plan over the period", () => {
    const r = parseAgentJson({ tokai: 2, tool: "claude-code", days: [dayV2] });
    assert.ok(r.ok);
    const month = periodValue(r.value.records, "month");
    assert.deepEqual(planVerdict(month, 10), { planCost: 10, multiple: 2, better: "plan" });
    assert.equal(planVerdict(month, 100)?.better, "api");
    assert.equal(planVerdict(month, null), null);
    // A year with one month of usage is compared with one month of fees.
    assert.equal(periodValue(r.value.records, "year").planMonths, 1);
  });
});
