import { buildShow } from "../countdown/show";
import { parseDay, WEEKDAYS_SHORT } from "../dates";
import type { PeriodStats } from "../stats";
import type { DayRecord } from "../types";
import { buildCity, heightOf, type City } from "./city";

/** The city of the period being looked at, for the recap and the share card. */
export type PeriodCity = {
  city: City;
  year: number;
  /** What the gate says. */
  sign: string;
  /** First day of the first building, YYYY-MM-DD. */
  start: string;
};

const monthShort = new Intl.DateTimeFormat("en-US", { month: "short" });

/** A year is the same skyline the stats page opens with. Shorter periods get a building a day. */
export function periodCity(stats: PeriodStats, records: DayRecord[]): PeriodCity {
  const { period, start: first } = stats.range;
  const year = first.getFullYear();
  if (period === "year") {
    const show = buildShow(records, year);
    if (show) return { city: buildCity(show), year, sign: String(year), start: show.start };
  }
  const top = Math.max(1, ...stats.dayTotals.map((d) => d.total));
  const lots = stats.dayTotals.map(({ total }, i) => ({
    from: i,
    to: i + 1,
    days: total > 0 ? 1 : 0,
    beat: Math.floor(i / 7),
    height: heightOf(total, top),
  }));
  const signs =
    period === "week"
      ? lots.map((_, i) => ({ lot: i, label: WEEKDAYS_SHORT[i] }))
      : lots.filter((_, i) => i % 7 === 0).map(({ from }) => ({ lot: from, label: `${from + 1}` }));
  return {
    city: { lots, signs },
    year,
    sign: monthShort.format(first),
    start: stats.range.days[0],
  };
}

/** The building a day belongs to, or none when it's outside the city. */
export function lotOfDay({ city, start }: PeriodCity, d: string): number[] {
  const day = Math.round((parseDay(d).getTime() - parseDay(start).getTime()) / 86_400_000);
  const i = city.lots.findIndex((lot) => day >= lot.from && day < lot.to);
  return i < 0 ? [] : [i];
}
