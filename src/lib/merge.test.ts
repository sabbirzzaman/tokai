import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeDay } from "./merge";
import type { DayRecord } from "./types";

const rec = (over: Partial<DayRecord>): DayRecord => ({
  tool: "claude-code",
  d: "2026-12-01",
  prompts: 5,
  sessions: 1,
  tokens: { input: 0, output: 0, cache: 0 },
  exact: true,
  models: {},
  projects: {},
  ...over,
});
const usage = (out: number) => ({
  tokens: { input: 0, output: out, cache: 0 },
  models: { "claude-opus-5-6": 1 },
  usage: { "claude-opus-5-6": { n: 1, in: 0, out, cw5: 0, cw1: 0, cr: 0 } },
});

describe("mergeDay", () => {
  it("keeps saved tokens when the logs are gone the next time", () => {
    const out = mergeDay(rec(usage(100)), rec({ prompts: 6 }));
    assert.equal(out.tokens.output, 100);
    assert.ok(out.usage);
    assert.equal(out.prompts, 6);
  });

  it("keeps a full day over leftovers, and replaces leftovers with a full day", () => {
    const full = rec(usage(100));
    const left = rec({ ...usage(3), partial: true });
    assert.equal(mergeDay(full, left).tokens.output, 100);
    assert.equal(mergeDay(full, left).partial, undefined);
    assert.equal(mergeDay(left, full).tokens.output, 100);
    assert.equal(mergeDay(left, full).partial, undefined);
  });

  it("takes the new copy as today grows, without adding", () => {
    const out = mergeDay(rec(usage(100)), rec({ ...usage(150), prompts: 8 }));
    assert.equal(out.tokens.output, 150);
    assert.equal(out.prompts, 8);
  });

  it("replaces chat days outright", () => {
    const chat = { tool: "chatgpt", exact: false } as const;
    assert.equal(mergeDay(rec({ ...chat, prompts: 9 }), rec({ ...chat, prompts: 2 })).prompts, 2);
  });
});
