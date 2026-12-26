import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildShow, decodeShow, encodeShow } from "../countdown/show";
import type { DayRecord } from "../types";
import { buildCity } from "./city";
import { APPROACH, layout, walked, WALK } from "./draw";

const rec = (d: string, prompts: number): DayRecord => ({
  tool: "claude-code",
  d,
  prompts,
  sessions: 1,
  tokens: { input: 0, output: 0, cache: 0 },
  exact: true,
  models: {},
  projects: {},
});
const today = new Date(2026, 11, 31);
const year = [
  ...["01", "03", "05", "07", "09"].map((m) => rec(`2026-${m}-10`, 5)),
  rec("2026-12-30", 40),
  rec("2026-12-31", 40),
];

describe("buildCity", () => {
  it("makes 52 weekly buildings, with empty lots for quiet weeks", () => {
    const city = buildCity(buildShow(year, 2026, today)!);
    assert.equal(city.lots.length, 52);
    assert.equal(city.lots.filter((l) => l.height > 0).length, 6);
    assert.deepEqual(
      city.signs.map((s) => s.label),
      "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "),
    );
  });

  it("counts December 31 and makes the busiest week the tallest", () => {
    const last = buildCity(buildShow(year, 2026, today)!).lots[51];
    assert.equal(last.days, 2);
    assert.equal(last.height, 1);
    assert.equal(last.beat, 11);
  });

  it("makes a building per day for a short history", () => {
    const city = buildCity(buildShow([rec("2026-12-31", 9)], 2026, today)!);
    assert.equal(city.lots.length, 84);
    assert.deepEqual([city.lots[83].height, city.lots[83].beat], [1, 11]);
    assert.equal(city.signs.length, 6);
  });

  it("looks the same from a shared link", () => {
    const show = buildShow(year, 2026, today)!;
    assert.deepEqual(buildCity(decodeShow(encodeShow(show))!), buildCity(show));
  });
});

describe("the scene", () => {
  it("never runs the city off the canvas", () => {
    for (let w = 210; w < 900; w += 7) {
      for (const lots of [52, 84]) {
        const { gap, slot, half } = layout(w, 260, 110, lots);
        assert.ok(gap + slot * half * 2 <= w, `${lots} lots in ${w}`);
      }
    }
  });

  it("walks forward without jumps and stops at the end", () => {
    let before = walked(0);
    for (let t = 0.02; t <= APPROACH + WALK + 1; t += 0.02) {
      const now = walked(t);
      assert.ok(now >= before && now - before < 0.12, `jump at ${t}`);
      before = now;
    }
    assert.equal(walked(-0.01), 0);
    assert.equal(walked(APPROACH + WALK), walked(APPROACH + WALK + 5));
  });
});
