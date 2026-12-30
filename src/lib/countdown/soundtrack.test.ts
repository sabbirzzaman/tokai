import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleRecords } from "../sample";
import { COUNT, CUT, END } from "./draw";
import { buildShow, type Show } from "./show";
import { buildUp, SOUND_SECONDS, LEAD, TICKS } from "./soundtrack";

const today = new Date(2026, 11, 31);
const year = buildShow(sampleRecords(today), 2026, today)!;

describe("the music", () => {
  it("builds with every second, up to full", () => {
    const oneDay: Show = { ...year, levels: year.levels.map((_, i) => (i === 200 ? 7 : 0)) };
    for (const show of [year, oneDay]) {
      const levels = buildUp(show);
      assert.equal(levels.length, COUNT);
      levels.forEach((l, i) => assert.ok(l > (levels[i - 1] ?? 0), `${i}: ${l}`));
      assert.ok(Math.abs(levels[COUNT - 1] - 1) < 1e-9);
    }
  });

  it("ticks on each of the last 10 seconds, before the power cut", () => {
    assert.deepEqual(TICKS, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    assert.ok(TICKS.at(-1)! < CUT);
  });

  it("lasts as long as the picture moves", () => {
    assert.equal(SOUND_SECONDS - LEAD, END);
  });
});
