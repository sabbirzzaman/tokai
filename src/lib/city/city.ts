import { addDays, parseDay } from "../dates";
import type { Show } from "../countdown/show";
import { recapSeason } from "../season";
import type { DayRecord } from "../types";

/**
 * A year as a city. Each building is a week, and the busier the week, the
 * taller it gets. People with a short history get a building per day instead.
 *
 * Built from the same 0 to 7 daily levels a shared link holds, so a friend
 * opening the link sees exactly the city its owner sees.
 */
export type Lot = {
  /** Index of its first day in the show. */
  from: number;
  /** Index of the day after its last one. */
  to: number;
  /** 0 is an empty lot, 1 the busiest. */
  height: number;
  /** Active days in it. */
  days: number;
  /** 0 to 11: which second of the countdown it belongs to. */
  beat: number;
};

export type City = {
  lots: Lot[];
  /** Labels along the street, by the lot they start at. */
  signs: { lot: number; label: string }[];
};

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const WEEKS = 52;

/** Height for an amount of work: small amounts still show, none is an empty lot. */
export const heightOf = (amount: number, top: number) =>
  amount > 0 ? Math.max(0.08, (amount / top) ** 0.7) : 0;

export function buildCity(show: Show): City {
  const weekly = show.mode === "months";
  const count = weekly ? WEEKS : show.levels.length;
  const start = parseDay(show.start);
  // Levels are on a square-root scale, so squaring brings back the volume.
  const volumes = Array.from({ length: count }, (_, i) => {
    const from = weekly ? i * 7 : i;
    // The year's last day or two belong to the last week.
    const to = weekly ? (i === WEEKS - 1 ? show.levels.length : from + 7) : from + 1;
    const levels = show.levels.slice(from, to);
    return {
      from,
      to,
      volume: levels.reduce((sum, n) => sum + n * n, 0),
      days: levels.filter(Boolean).length,
    };
  });
  const top = Math.max(1, ...volumes.map((v) => v.volume));

  const lots = volumes.map(({ from, to, volume, days }): Lot => {
    // A week belongs to the month its middle day is in.
    const beat = weekly
      ? addDays(start, Math.min(from + 3, show.levels.length - 1)).getMonth()
      : Math.floor(from / 7);
    return { from, to, days, beat, height: heightOf(volume, top) };
  });

  const signs: City["signs"] = [];
  lots.forEach((lot, i) => {
    if (i > 0 && lots[i - 1].beat === lot.beat) return;
    if (weekly) return signs.push({ lot: i, label: MONTHS[lot.beat] });
    if (lot.beat % 2) return;
    const d = addDays(start, lot.from);
    signs.push({ lot: i, label: `${MONTHS[d.getMonth()]} ${d.getDate()}` });
  });
  return { lots, signs };
}

/** The year to build: the one the season is about if it has days, else the latest. */
export function cityYear(records: DayRecord[], today = new Date()): number {
  const years = records.filter((r) => r.prompts > 0).map((r) => Number(r.d.slice(0, 4)));
  const season = recapSeason(today)?.year;
  if (season && (years.includes(season) || !years.length)) return season;
  return years.length ? Math.max(...years) : today.getFullYear();
}
