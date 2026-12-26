import { addDays, dayKey, parseDay } from "../dates";
import type { DayRecord } from "../types";
import { periodValue } from "../value";

/**
 * The data behind the 12-second countdown: how busy each day was, on a scale
 * of 0 to 7, plus the totals on the last frame. Nothing else goes in a shared
 * link, so names and exact daily counts stay on the person's device.
 */
export type Show = {
  year: number;
  /** One second per month, or per week for people with a short history. */
  mode: "months" | "weeks";
  /** The first day in `levels`, YYYY-MM-DD. */
  start: string;
  /** 0 = no AI that day, 7 = one of the busiest. */
  levels: number[];
  /** Active days and prompts in the whole year. */
  days: number;
  prompts: number;
  /** Whole dollars at API list prices, or null when hidden or unknown. */
  dollars: number | null;
  /** Days the dollars cover, when that isn't the whole year. */
  dollarDays: number | null;
};

const TOP = 7;
const WEEKS_DAYS = 84;
/** With fewer active months than this, the countdown uses the last 12 weeks. */
const MIN_MONTHS = 6;

export const daysInYear = (year: number) =>
  Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000);

function toLevels(totals: number[]): number[] {
  const active = totals.filter((n) => n > 0).sort((a, b) => a - b);
  if (!active.length) return totals.map(() => 0);
  // Scale to a very busy day, not the single busiest, so one spike doesn't flatten the rest.
  const cap = active[Math.floor((active.length - 1) * 0.95)];
  return totals.map((n) =>
    n > 0 ? Math.max(1, Math.min(TOP, Math.round(TOP * Math.sqrt(n / cap)))) : 0,
  );
}

export function buildShow(records: DayRecord[], year: number, today = new Date()): Show | null {
  const inYear = records.filter((r) => r.d.startsWith(`${year}-`));
  const byDay = new Map<string, number>();
  for (const r of inYear) if (r.prompts > 0) byDay.set(r.d, (byDay.get(r.d) ?? 0) + r.prompts);
  if (!byDay.size) return null;

  const months = new Set([...byDay.keys()].map((d) => d.slice(0, 7))).size;
  const lastDay = new Date(year, 11, 31);
  const end = today < lastDay ? today : lastDay;
  const recent = addDays(end, 1 - WEEKS_DAYS);
  // The last 12 weeks only make sense when something happened in them.
  const inRecent = [...byDay.keys()].some((d) => d >= dayKey(recent));
  const mode = months >= MIN_MONTHS || !inRecent ? "months" : "weeks";
  const first = mode === "months" ? new Date(year, 0, 1) : recent;
  const count = mode === "months" ? daysInYear(year) : WEEKS_DAYS;
  const totals = Array.from({ length: count }, (_, i) => byDay.get(dayKey(addDays(first, i))) ?? 0);

  const value = periodValue(inYear, "year");
  const dollars = Math.round(value.dollars);
  return {
    year,
    mode,
    start: dayKey(first),
    levels: toLevels(totals),
    days: byDay.size,
    prompts: [...byDay.values()].reduce((a, b) => a + b, 0),
    dollars: dollars >= 1 ? dollars : null,
    dollarDays: dollars >= 1 ? value.coveredDays : null,
  };
}

const monthName = new Intl.DateTimeFormat("en-US", { month: "long" });
const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

export type Beat = { caption: string; from: number; to: number; active: number };

/** The 12 seconds: which days each one covers and what it's called. */
export function beats(show: Show): Beat[] {
  const start = parseDay(show.start);
  return Array.from({ length: 12 }, (_, i) => {
    let from = i * 7;
    let to = from + 7;
    let caption = `Week of ${shortDay.format(addDays(start, from))}`;
    if (show.mode === "months") {
      const dayOfYear = (m: number) =>
        Math.round((Date.UTC(show.year, m, 1) - Date.UTC(show.year, 0, 1)) / 86_400_000);
      from = dayOfYear(i);
      to = dayOfYear(i + 1);
      caption = monthName.format(new Date(show.year, i, 1));
    }
    return { caption, from, to, active: show.levels.slice(from, to).filter(Boolean).length };
  });
}

/* ---- The part of a shared link after "#" ---- */

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** Two days (3 bits each) per character. */
const packLevels = (levels: number[]) =>
  Array.from(
    { length: Math.ceil(levels.length / 2) },
    (_, i) => ALPHABET[levels[i * 2] * 8 + (levels[i * 2 + 1] ?? 0)],
  ).join("");

export function encodeShow(show: Show): string {
  const q = new URLSearchParams({
    y: String(show.year),
    l: packLevels(show.levels),
    n: String(show.days),
    p: String(show.prompts),
  });
  if (show.mode === "weeks") q.set("w", show.start);
  if (show.dollars !== null) q.set("v", String(show.dollars));
  if (show.dollars !== null && show.dollarDays !== null) q.set("c", String(show.dollarDays));
  return q.toString();
}

function whole(v: string | null, max: number): number | null {
  if (v === null || !/^\d{1,12}$/.test(v)) return null;
  const n = Number(v);
  return n <= max ? n : null;
}

/** Reads a link's fragment. Anyone can edit a link, so anything odd is refused. */
export function decodeShow(fragment: string): Show | null {
  const q = new URLSearchParams(fragment.replace(/^#/, ""));
  const year = whole(q.get("y"), 2100);
  const days = whole(q.get("n"), 366);
  const prompts = whole(q.get("p"), 1e9);
  const packed = q.get("l") ?? "";
  if (!year || year < 2020 || !days || !prompts) return null;

  const week = q.get("w");
  const mode = week === null ? "months" : "weeks";
  if (week !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(week) || dayKey(parseDay(week)) !== week) return null;
  }
  const count = mode === "months" ? daysInYear(year) : WEEKS_DAYS;
  if (packed.length !== Math.ceil(count / 2)) return null;
  const levels: number[] = [];
  for (const ch of packed) {
    const n = ALPHABET.indexOf(ch);
    if (n < 0) return null;
    levels.push(n >> 3, n & 7);
  }
  levels.length = count;

  const dollars = whole(q.get("v"), 1e8) || null;
  return {
    year,
    mode,
    start: week ?? `${year}-01-01`,
    levels,
    days,
    prompts,
    dollars,
    dollarDays: dollars ? whole(q.get("c"), 366) : null,
  };
}
