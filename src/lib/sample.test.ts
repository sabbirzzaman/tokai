import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCity } from "./city/city";
import { buildShow } from "./countdown/show";
import { parseDay, weekdayIndex } from "./dates";
import { sampleRecords } from "./sample";
import { computeStats } from "./stats";

const today = new Date(2026, 11, 31);
const records = sampleRecords(today);
const prompts = (from: string, to: string) =>
  records.filter((r) => r.d >= from && r.d <= to).reduce((sum, r) => sum + r.prompts, 0);

describe("the sample year", () => {
  it("covers 2026 from the first day to the last, with a building every week", () => {
    const coding = records.filter((r) => r.tool === "claude-code");
    assert.deepEqual([coding[0].d, coding.at(-1)!.d], ["2026-01-01", "2026-12-31"]);
    const { lots } = buildCity(buildShow(records, 2026, today)!);
    for (const lot of lots) assert.ok(lot.height > 0.1, `week from day ${lot.from}`);
  });

  it("looks the same whenever it's opened, and carries on after New Year", () => {
    const later = sampleRecords(new Date(2027, 1, 3));
    assert.equal(later.at(-1)!.d <= "2027-02-03", true);
    assert.ok(later.some((r) => r.d > "2027-01-20"));
    assert.deepEqual(
      later.filter((r) => r.d < "2027"),
      records,
    );
    assert.deepEqual(sampleRecords(new Date(2026, 5, 1)), records);
  });

  it("has workdays, quiet weeks, a streak in spring and a busy end", () => {
    const weekend = records.filter((r) => weekdayIndex(parseDay(r.d)) >= 5);
    const share = weekend.reduce((sum, r) => sum + r.prompts, 0) / prompts("2026", "2027");
    assert.ok(share < 0.15, `weekends: ${share}`);
    assert.ok(prompts("2026-07-01", "2026-07-07") < prompts("2026-06-15", "2026-06-21") / 3);
    assert.ok(computeStats(records, "year", 0, today).streak.longest >= 42);
    const spring = new Set(
      records.map((r) => r.d).filter((d) => d >= "2026-04-06" && d <= "2026-05-17"),
    );
    assert.equal(spring.size, 42);
    assert.ok(prompts("2026-11-01", "2026-12-31") > prompts("2026-01-01", "2026-02-28") * 2);
  });
});
