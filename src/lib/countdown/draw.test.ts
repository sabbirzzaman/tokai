import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleRecords } from "../sample";
import { camera, COUNT, CUT, plan, power, RUN_UP } from "./draw";
import { buildShow } from "./show";

const today = new Date(2026, 11, 26);
const year = buildShow(sampleRecords(today), 2026, today)!;
const recent = sampleRecords(today).filter((r) => r.d > "2026-10-10");
const weeks = buildShow(recent, 2026, today)!;

describe("the walk", () => {
  it("starts at the gate, and only goes forward, without jumps", () => {
    assert.equal(camera(-RUN_UP - 5), 0);
    for (let t = -RUN_UP; t < COUNT; t += 1 / 60) {
      const step = camera(t + 1 / 60) - camera(t);
      assert.ok(step >= 0 && step < 0.05, `${t}: ${step}`);
    }
  });
});

describe("the power", () => {
  it("comes back to every building within its own second", () => {
    for (const show of [year, weeks]) {
      const { city, lightAt } = plan(show);
      city.lots.forEach((lot, i) => {
        assert.ok(lightAt[i] >= lot.beat && lightAt[i] < lot.beat + 0.5);
        assert.equal(power(lot.beat, lightAt[i]), 0);
        if (lot.beat + 0.99 < CUT) assert.ok(power(lot.beat + 0.99, lightAt[i]) >= 1);
      });
    }
  });

  it("is out everywhere for the last moment", () => {
    for (const on of plan(year).lightAt) assert.equal(power(COUNT - 0.01, on), 0);
  });
});

describe("the beams", () => {
  it("has one for every active day, on its own building", () => {
    for (const show of [year, weeks]) {
      const { beams, city } = plan(show);
      assert.equal(beams.length, show.levels.filter(Boolean).length);
      for (const b of beams) {
        const lot = city.lots[b.lot];
        assert.ok(b.day >= lot.from && b.day < lot.to);
        assert.ok(b.across > 0 && b.across < 1);
        assert.equal(b.level, show.levels[b.day]);
      }
    }
  });
});
