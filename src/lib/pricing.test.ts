import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { usageCost, type ModelUsage } from "./pricing";

const M = 1_000_000;
const one: ModelUsage = { n: 1, in: M, out: M, cw5: M, cw1: M, cr: M };

describe("usageCost", () => {
  it("prices the latest models at list price", () => {
    // input + output + 5m cache write + 1h cache write + cache read
    assert.equal(usageCost("claude-opus-5-6", one)?.toFixed(2), "37.20");
    assert.equal(usageCost("claude-sonnet-5-6", one)?.toFixed(2), "18.60");
  });

  it("doubles fast mode and ignores a release date in the name", () => {
    assert.equal(usageCost("claude-opus-5-6 fast", one)?.toFixed(2), "74.40");
    assert.equal(usageCost("claude-opus-5-6-20261201", one)?.toFixed(2), "37.20");
  });

  it("returns null for a model it doesn't know", () => {
    assert.equal(usageCost("some-new-model", one), null);
  });
});
