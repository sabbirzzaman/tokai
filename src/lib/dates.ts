export type Period = "week" | "month" | "year";

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Monday = 0 … Sunday = 6. */
export function weekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export type Range = {
  period: Period;
  start: Date;
  /** Inclusive. */
  end: Date;
  days: string[];
  title: string;
  /** Short name for sentences: "this month", "November", "2025". */
  noun: string;
  isCurrent: boolean;
};

const monthFmt = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
const monthOnly = new Intl.DateTimeFormat("en-US", { month: "long" });
const shortFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

export function periodRange(period: Period, offset: number, today = new Date()): Range {
  const t = startOfDay(today);
  let start: Date;
  let end: Date;
  if (period === "week") {
    start = addDays(t, -weekdayIndex(t) + offset * 7);
    end = addDays(start, 6);
  } else if (period === "month") {
    start = new Date(t.getFullYear(), t.getMonth() + offset, 1);
    end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
  } else {
    start = new Date(t.getFullYear() + offset, 0, 1);
    end = new Date(start.getFullYear(), 11, 31);
  }
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(dayKey(d));

  let title: string;
  let noun: string;
  if (period === "week") {
    const sameMonth = start.getMonth() === end.getMonth();
    title = sameMonth
      ? `${shortFmt.format(start)} – ${end.getDate()}, ${end.getFullYear()}`
      : `${shortFmt.format(start)} – ${shortFmt.format(end)}, ${end.getFullYear()}`;
    noun =
      offset === 0
        ? "this week"
        : offset === -1
          ? "last week"
          : `the week of ${shortFmt.format(start)}`;
  } else if (period === "month") {
    title = monthFmt.format(start);
    noun = offset === 0 ? "this month" : monthOnly.format(start);
  } else {
    title = String(start.getFullYear());
    noun = offset === 0 ? "this year" : String(start.getFullYear());
  }
  return { period, start, end, days, title, noun, isCurrent: offset === 0 };
}

/** Days of the range that have already happened (today included). */
export function elapsedDays(range: Range, today = new Date()): string[] {
  const t = dayKey(today);
  return range.days.filter((d) => d <= t);
}

export function formatHour(h: number): string {
  if (h === 0) return "12 am";
  if (h === 12) return "12 pm";
  return h < 12 ? `${h} am` : `${h - 12} pm`;
}

const longDay = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});
export const formatDay = (key: string) => longDay.format(parseDay(key));
export const formatShort = (key: string) => shortFmt.format(parseDay(key));

export const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
