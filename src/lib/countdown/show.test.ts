import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countdownSeason, midnightStart } from "../season";
import type { DayRecord } from "../types";
import { beats, buildShow, decodeShow, encodeShow } from "./show";

const rec = (d: string, prompts: number): DayRecord => ({
  tool: "claude-code",
  d,
  prompts,
  sessions: 1,
  tokens: { input: 0, output: 0, cache: 0 },
  exact: true,
  models: {},
  projects: { "secret-project": prompts },
});
const today = new Date(2026, 11, 26);
const longYear = [1, 3, 5, 7, 9, 12].map((m) => rec(`2026-${String(m).padStart(2, "0")}-10`, m));

describe("buildShow", () => {
  it("gives each month one second", () => {
    const show = buildShow([...longYear, rec("2025-12-31", 99)], 2026, today)!;
    assert.equal(show.mode, "months");
    assert.equal(show.levels.length, 365);
    assert.equal(show.days, 6);
    assert.equal(show.prompts, 37);
    const b = beats(show);
    assert.deepEqual(
      b.map((x) => x.active),
      [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1],
    );
    assert.equal(b[0].caption, "January");
    assert.deepEqual([b[11].from, b[11].to], [334, 365]);
  });

  it("uses the last 12 weeks for a short history", () => {
    const show = buildShow([rec("2026-12-25", 5), rec("2026-11-02", 9)], 2026, today)!;
    assert.equal(show.mode, "weeks");
    assert.equal(show.start, "2026-10-04");
    assert.equal(show.levels.length, 84);
    assert.equal(beats(show)[0].caption, "Week of Oct 4");
    assert.equal(beats(show)[11].active, 1);
  });

  it("has nothing to show without activity that year", () => {
    assert.equal(buildShow([rec("2025-05-05", 5)], 2026, today), null);
  });
});

describe("share link", () => {
  it("survives a round trip, short, with no names in it", () => {
    for (const records of [longYear, [rec("2026-12-25", 5)]]) {
      const show = buildShow(records, 2026, today)!;
      const link = encodeShow({ ...show, dollars: 764, dollarDays: 32 });
      assert.deepEqual(decodeShow("#" + link), { ...show, dollars: 764, dollarDays: 32 });
      assert.ok(link.length < 260);
      assert.ok(!link.includes("secret"));
    }
  });

  it("refuses links that were cut off or edited into nonsense", () => {
    const link = encodeShow(buildShow(longYear, 2026, today)!);
    assert.equal(decodeShow(link.replace(/l=.{10}/, "l=")), null);
    assert.equal(decodeShow(link.replace("n=6", "n=-6")), null);
    assert.equal(decodeShow(link.replace("y=2026", "y=1")), null);
    assert.equal(decodeShow(link + "&w=2026-13-45"), null);
    assert.equal(decodeShow(""), null);
  });
});

describe("season", () => {
  it("runs from December 1 to January 15, for 2026 only", () => {
    assert.equal(countdownSeason(new Date(2026, 10, 30)), null);
    assert.deepEqual(countdownSeason(new Date(2026, 11, 1)), { complete: false });
    assert.deepEqual(countdownSeason(new Date(2027, 0, 15)), { complete: true });
    assert.equal(countdownSeason(new Date(2027, 0, 16)), null);
    assert.equal(countdownSeason(new Date(2027, 11, 20)), null);
  });

  it("starts 12 seconds before midnight", () => {
    const at = new Date(midnightStart());
    assert.deepEqual(
      [at.getMonth(), at.getDate(), at.getHours(), at.getMinutes(), at.getSeconds()],
      [11, 31, 23, 59, 48],
    );
  });
});
