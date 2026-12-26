import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildShow, decodeShow, encodeShow } from "../countdown/show";
import type { DayRecord } from "../types";
import { buildCity, cityYear } from "./city";
import { APPROACH, layout, lotAt, walked, WALK } from "./draw";
import { busiestLot, lotStory } from "./lot";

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
      assert.ok(now >= before && now - before < 0.2, `jump at ${t}`);
      before = now;
    }
    assert.equal(walked(-0.01), 0);
    assert.equal(walked(APPROACH + WALK), walked(APPROACH + WALK + 5));
  });
});

describe("looking into a building", () => {
  it("adds up exactly the days it stands for", () => {
    const show = buildShow(year, 2026, today)!;
    const city = buildCity(show);
    // Each building starts where the last one ended, and none is left out.
    assert.equal(city.lots[0].from, 0);
    city.lots.forEach((lot, i) => assert.equal(lot.to, city.lots[i + 1]?.from ?? 365));
    const stories = city.lots.map((_, i) => lotStory(year, show, city, i));
    assert.equal(
      stories.reduce((sum, x) => sum + x.prompts, 0),
      show.prompts,
    );
    const last = stories[51];
    assert.deepEqual([last.title, last.prompts, last.active], ["Dec 24 to 31", 80, 2]);
    assert.equal(last.dollars, null);
    assert.equal(stories[4].title, "Jan 29 to Feb 4");
  });

  it("names the busiest one by its prompts, even when others look as tall", () => {
    const days = [rec("2026-12-10", 57), rec("2026-12-20", 64), rec("2026-12-21", 60)];
    const show = buildShow(days, 2026, today)!;
    const city = buildCity(show);
    assert.equal(lotStory(days, show, city, busiestLot(days, show, city)).prompts, 64);
  });

  it("finds the building under the pointer, on either side of the gate", () => {
    const place = layout(1400, 600, 300, 52);
    const middle = (i: number) =>
      700 +
      (i < 26 ? -place.gap / 2 - (26 - i) * place.slot : place.gap / 2 + (i - 26) * place.slot) +
      place.slot / 2;
    for (let i = 0; i < 52; i++) assert.equal(lotAt(place, 1400, middle(i), 52), i);
    assert.equal(lotAt(place, 1400, 0, 52), 0);
    assert.equal(lotAt(place, 1400, 1400, 52), 51);
    assert.equal(lotAt(place, 1400, 690, 52), 25);
    assert.equal(lotAt(place, 1400, 710, 52), 26);
  });
});

describe("cityYear", () => {
  it("stays on the finished year in early January", () => {
    const both = [...year, rec("2027-01-02", 4)];
    assert.equal(cityYear(both, new Date(2027, 0, 5)), 2026);
    assert.equal(cityYear(both, new Date(2027, 1, 5)), 2027);
    assert.equal(cityYear([rec("2025-03-01", 4)], today), 2025);
  });
  it("shows the whole year when the last 12 weeks were empty", () => {
    const show = buildShow([rec("2026-03-01", 4)], 2026, today)!;
    assert.equal(show.mode, "months");
    assert.ok(show.levels.some(Boolean));
  });
});
