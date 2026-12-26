import type { Show } from "../countdown/show";
import { addDays, dayKey, formatDay, formatShort, parseDay } from "../dates";
import { formatInt } from "../format";
import { formatUsd } from "../pricing";
import type { DayRecord } from "../types";
import { periodValue } from "../value";
import type { City } from "./city";

/** What went on in one building: a week, or a day for a short history. */
export type LotStory = {
  title: string;
  /** Every day in it, in order. */
  days: { d: string; prompts: number }[];
  active: number;
  prompts: number;
  sessions: number;
  /** At API list prices, or null when nothing in it could be priced. */
  dollars: number | null;
  /** Active days the dollars leave out, because their token counts are gone. */
  unpricedDays: number;
};

export function lotStory(records: DayRecord[], show: Show, city: City, i: number): LotStory {
  const { from, to } = city.lots[i];
  const start = parseDay(show.start);
  const keys = Array.from({ length: to - from }, (_, n) => dayKey(addDays(start, from + n)));
  const [first, last] = [keys[0], keys[keys.length - 1]];
  const inside = records.filter((r) => r.d >= first && r.d <= last);
  const days = keys.map((d) => ({
    d,
    prompts: inside.filter((r) => r.d === d).reduce((sum, r) => sum + r.prompts, 0),
  }));
  const value = periodValue(inside, "week");
  const sameMonth = first.slice(0, 7) === last.slice(0, 7);
  return {
    title:
      first === last
        ? formatDay(first)
        : `${formatShort(first)} to ${sameMonth ? Number(last.slice(8)) : formatShort(last)}`,
    days,
    active: days.filter((x) => x.prompts > 0).length,
    prompts: days.reduce((sum, x) => sum + x.prompts, 0),
    sessions: inside.reduce((sum, r) => sum + r.sessions, 0),
    dollars: value.dollars > 0 ? value.dollars : null,
    unpricedDays: value.daysWithoutUsage,
  };
}

/** The building with the most prompts. Heights are rounded, so they can't tell. */
export function busiestLot(records: DayRecord[], show: Show, city: City): number {
  const start = parseDay(show.start).getTime();
  const prompts = city.lots.map(() => 0);
  for (const r of records) {
    const day = Math.round((parseDay(r.d).getTime() - start) / 86_400_000);
    const i = city.lots.findIndex((lot) => day >= lot.from && day < lot.to);
    if (i >= 0) prompts[i] += r.prompts;
  }
  return prompts.indexOf(Math.max(...prompts));
}

/** The same thing in a sentence, for screen readers. */
export function describeLot(s: LotStory): string {
  if (!s.prompts) return `${s.title}: no prompts`;
  const parts = [`${formatInt(s.prompts)} prompts`];
  if (s.days.length > 1) parts.push(`${s.active} active ${s.active === 1 ? "day" : "days"}`);
  if (s.dollars !== null) parts.push(`${formatUsd(s.dollars)} at API prices`);
  return `${s.title}: ${parts.join(", ")}`;
}
