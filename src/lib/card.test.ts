import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cardData, cardQuery, parseCardQuery } from "./card";
import { SAMPLE_PLAN, sampleRecords } from "./sample";
import { computeStats } from "./stats";

const today = new Date(2026, 10, 28);
const stats = computeStats(sampleRecords(today), "month", 0, today);

describe("share card value", () => {
  it("carries the value and plan cost through the image URL", () => {
    const d = cardData(stats, { tokens: false, sample: true, plan: SAMPLE_PLAN });
    assert.ok(d.value && d.value > 0);
    assert.equal(d.planCost, SAMPLE_PLAN);
    const back = parseCardQuery(new URLSearchParams(cardQuery(d, "ultra", "post"))).data;
    assert.equal(back.value, d.value);
    assert.equal(back.planCost, SAMPLE_PLAN);
  });

  it("leaves money off when hidden, and the plan off for pay-per-use", () => {
    assert.equal(cardData(stats, { tokens: false, sample: true, value: false }).value, null);
    const perUse = cardData(stats, { tokens: false, sample: true, plan: 0 });
    assert.ok(perUse.value);
    assert.equal(perUse.planCost, null);
  });

  it("ignores a plan cost without a value", () => {
    const q = new URLSearchParams({ a: "3", of: "7", pc: "200" });
    const d = parseCardQuery(q).data;
    assert.equal(d.value, null);
    assert.equal(d.planCost, null);
  });
});
