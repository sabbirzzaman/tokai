import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cardData } from "./card";
import { lotOfDay, periodCity } from "./city/period";
import { SAMPLE_PLAN, sampleRecords } from "./sample";
import { computeStats } from "./stats";

const today = new Date(2026, 10, 28);
const records = sampleRecords(today);
const month = computeStats(records, "month", 0, today);
const shown = { tokens: false, sample: true };

describe("share card", () => {
  it("compares the value with the plan", () => {
    const d = cardData(month, { ...shown, plan: SAMPLE_PLAN });
    assert.equal(d.heading, "My November with AI");
    assert.match(d.sign, /^\$/);
    assert.match(d.multiple!.of, /\$200/);
    assert.equal(cardData(month, { ...shown, plan: 0 }).multiple, null);
  });

  it("shows active days, and no money anywhere, when the value is hidden", () => {
    const d = cardData(month, { ...shown, value: false, plan: SAMPLE_PLAN });
    assert.equal(d.sign, String(month.activeDays));
    assert.ok(!JSON.stringify(d).includes("$"));
  });

  it("says so when the dollars cover fewer days", () => {
    const value = { ...month.value, coveredDays: 9 };
    assert.match(cardData({ ...month, value }, shown).about, /over 9 days$/);
  });

  it("never has a project name or chat title in it", () => {
    for (const period of ["week", "month", "year"] as const) {
      const stats = computeStats(records, period, 0, today);
      const text = JSON.stringify(cardData(stats, { ...shown, tokens: true, plan: 20 }));
      const names = new Set(records.flatMap((r) => Object.keys(r.projects)));
      assert.ok(names.size > 0);
      for (const name of names) assert.ok(!text.includes(name), name);
    }
  });
});

describe("the city of a period", () => {
  it("has a building a day for a month and a week, and a year of weeks", () => {
    const november = periodCity(month, records);
    assert.equal(november.city.lots.length, 30);
    assert.equal(november.sign, "Nov");
    assert.equal(november.city.lots.filter((l) => l.height > 0).length, month.activeDays);
    assert.equal(Math.max(...november.city.lots.map((l) => l.height)), 1);

    const week = periodCity(computeStats(records, "week", 0, today), records);
    assert.deepEqual([week.city.lots.length, week.city.signs[0].label], [7, "Mon"]);
    const year = periodCity(computeStats(records, "year", 0, today), records);
    assert.deepEqual([year.city.lots.length, year.sign], [52, "2026"]);
  });

  it("finds the building of a day", () => {
    const november = periodCity(month, records);
    assert.deepEqual(lotOfDay(november, "2026-11-12"), [11]);
    assert.deepEqual(lotOfDay(november, "2026-12-01"), []);
    const year = periodCity(computeStats(records, "year", 0, today), records);
    assert.deepEqual(lotOfDay(year, "2026-01-08"), [1]);
    assert.deepEqual(lotOfDay(year, "2026-12-31"), [51]);
  });
});
