import {
  addDays,
  dayKey,
  elapsedDays,
  formatDay,
  formatHour,
  parseDay,
  periodRange,
  weekdayIndex,
  WEEKDAYS,
  type Period,
  type Range,
} from "./dates";
import { formatInt, formatPct } from "./format";
import { TOOLS, type ToolId } from "./tools";
import type { DayRecord } from "./types";
import { periodValue, type PeriodValue } from "./value";

export type Mark = { d: string; tool: ToolId };

export type Bucket = {
  key: string;
  label: string;
  /** Long label for screen readers and the detail line. */
  long: string;
  total: number;
  byTool: Partial<Record<ToolId, number>>;
  future: boolean;
};

export type Archetype = { name: string; line: string };

export type PeriodStats = {
  range: Range;
  elapsed: number;
  activeDays: number;
  /** One mark per active day, colored by the AI used most that day. */
  marks: Mark[];
  prompts: number;
  sessions: number;
  promptsPerSession: number;
  tokens: { input: number; output: number; cache: number; total: number; exactShare: number };
  prev: { activeDays: number; elapsed: number; prompts: number; promptsPerSession: number };
  streak: { current: number; longest: number; longestInPeriod: number };
  buckets: Bucket[];
  dayTotals: { d: string; total: number; future: boolean }[];
  split: { tool: ToolId; prompts: number; share: number }[];
  hours: number[] | null;
  peakHour: number | null;
  weekdays: number[];
  projects: { name: string; prompts: number; tool: ToolId }[];
  models: { name: string; replies: number }[];
  busiestDay: { d: string; prompts: number } | null;
  insights: string[];
  archetype: Archetype | null;
  tools: ToolId[];
  /** API-price value of coding-agent usage in this period. */
  value: PeriodValue;
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function indexByDay(records: DayRecord[]) {
  const map = new Map<string, DayRecord[]>();
  for (const r of records) {
    const list = map.get(r.d);
    if (list) list.push(r);
    else map.set(r.d, [r]);
  }
  return map;
}

function totalsFor(byDay: Map<string, DayRecord[]>, days: string[]) {
  let prompts = 0;
  let sessions = 0;
  let active = 0;
  for (const d of days) {
    const list = byDay.get(d);
    if (!list) continue;
    const p = sum(list.map((r) => r.prompts));
    prompts += p;
    sessions += sum(list.map((r) => r.sessions));
    if (p > 0) active++;
  }
  return { prompts, sessions, active, pps: sessions ? prompts / sessions : 0 };
}

function longestRun(days: string[], isActive: (d: string) => boolean) {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = isActive(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

function streaks(byDay: Map<string, DayRecord[]>, today: Date) {
  const active = new Set(
    [...byDay.entries()].filter(([, l]) => sum(l.map((r) => r.prompts)) > 0).map(([d]) => d),
  );
  // Today without activity yet doesn't break a streak that ran through yesterday.
  let cursor = active.has(dayKey(today)) ? today : addDays(today, -1);
  let current = 0;
  while (active.has(dayKey(cursor))) {
    current++;
    cursor = addDays(cursor, -1);
  }
  const sorted = [...active].sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev && dayKey(addDays(parseDay(prev), 1)) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  return { current, longest, active };
}

const monthShort = new Intl.DateTimeFormat("en-US", { month: "short" });
const monthLong = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

function buildBuckets(range: Range, byDay: Map<string, DayRecord[]>, today: string): Bucket[] {
  const add = (b: Bucket, list: DayRecord[] | undefined) => {
    for (const r of list ?? []) {
      b.byTool[r.tool] = (b.byTool[r.tool] ?? 0) + r.prompts;
      b.total += r.prompts;
    }
  };
  if (range.period === "year") {
    return Array.from({ length: 12 }, (_, m) => {
      const first = new Date(range.start.getFullYear(), m, 1);
      const b: Bucket = {
        key: dayKey(first),
        label: monthShort.format(first),
        long: monthLong.format(first),
        total: 0,
        byTool: {},
        future: dayKey(first) > today,
      };
      for (const d of range.days) if (parseDay(d).getMonth() === m) add(b, byDay.get(d));
      return b;
    });
  }
  return range.days.map((d) => {
    const date = parseDay(d);
    const b: Bucket = {
      key: d,
      label:
        range.period === "week" ? WEEKDAYS[weekdayIndex(date)].slice(0, 3) : String(date.getDate()),
      long: formatDay(d),
      total: 0,
      byTool: {},
      future: d > today,
    };
    add(b, byDay.get(d));
    return b;
  });
}

function archetypeFor(s: {
  peakHour: number | null;
  hours: number[] | null;
  weekdays: number[];
  split: PeriodStats["split"];
  promptsPerSession: number;
  prompts: number;
}): Archetype | null {
  if (s.prompts < 20) return null;
  const facts: string[] = [];

  let time = "Daytime";
  if (s.hours && s.peakHour !== null) {
    const night = sum([22, 23, 0, 1, 2, 3, 4].map((h) => s.hours![h])) / Math.max(1, sum(s.hours));
    const morning = sum([5, 6, 7, 8, 9].map((h) => s.hours![h])) / Math.max(1, sum(s.hours));
    if (night >= 0.28) {
      time = "Night Owl";
      facts.push(`${formatPct(night)} of your prompts land after 10 pm`);
    } else if (morning >= 0.22) {
      time = "Early Bird";
      facts.push(`${formatPct(morning)} of your prompts land before 10 am`);
    } else if (s.peakHour >= 17) {
      time = "Evening";
      facts.push(`you peak around ${formatHour(s.peakHour)}`);
    } else {
      facts.push(`you peak around ${formatHour(s.peakHour)}`);
    }
  }
  const weekend = (s.weekdays[5] + s.weekdays[6]) / Math.max(1, sum(s.weekdays));
  if (weekend >= 0.38) {
    time = "Weekend";
    facts.unshift(`${formatPct(weekend)} of your prompts happen on weekends`);
  }

  const codeShare = sum(s.split.filter((x) => TOOLS[x.tool].group === "code").map((x) => x.share));
  let noun: string;
  if (s.split.length >= 3 && s.split[0].share < 0.5) {
    noun = "Juggler";
    facts.push(`you spread your prompts across ${s.split.length} AIs`);
  } else if (codeShare >= 0.6) {
    noun = "Builder";
    facts.push(`${formatPct(codeShare)} go to coding tools`);
  } else if (s.promptsPerSession >= 10) {
    noun = "Deep Diver";
    facts.push(`your sessions run ${s.promptsPerSession.toFixed(1)} prompts deep`);
  } else if (s.promptsPerSession <= 4) {
    noun = "Quick Asker";
    facts.push(`you keep sessions short, ${s.promptsPerSession.toFixed(1)} prompts each`);
  } else {
    noun = "Thinker";
    facts.push(`${formatPct(1 - codeShare)} go to chat apps`);
  }

  const line = facts.slice(0, 2).join(", and ");
  return { name: `${time} ${noun}`, line: line.charAt(0).toUpperCase() + line.slice(1) + "." };
}

export function computeStats(
  records: DayRecord[],
  period: Period,
  offset: number,
  today = new Date(),
): PeriodStats {
  const range = periodRange(period, offset, today);
  const todayKey = dayKey(today);
  const elapsed = elapsedDays(range, today);
  const byDay = indexByDay(records);

  const inRange = records.filter(
    (r) => r.d >= range.days[0] && r.d <= range.days[range.days.length - 1],
  );
  const prompts = sum(inRange.map((r) => r.prompts));
  const sessions = sum(inRange.map((r) => r.sessions));

  const marks: Mark[] = [];
  const dayTotals = range.days.map((d) => {
    const list = byDay.get(d) ?? [];
    const total = sum(list.map((r) => r.prompts));
    if (total > 0) {
      const top = list.reduce((a, b) => (b.prompts > a.prompts ? b : a));
      marks.push({ d, tool: top.tool });
    }
    return { d, total, future: d > todayKey };
  });

  // Previous period, compared over the same number of elapsed days so a
  // half-finished month isn't judged against a full one.
  const prevRange = periodRange(period, offset - 1, today);
  const prevDays = prevRange.days.slice(0, Math.max(elapsed.length, 1));
  const prevTotals = totalsFor(byDay, prevDays);

  const input = sum(inRange.map((r) => r.tokens.input));
  const output = sum(inRange.map((r) => r.tokens.output));
  const cache = sum(inRange.map((r) => r.tokens.cache));
  const total = input + output + cache;
  const exactTotal = sum(
    inRange.filter((r) => r.exact).map((r) => r.tokens.input + r.tokens.output + r.tokens.cache),
  );

  const byTool = new Map<ToolId, number>();
  for (const r of inRange) byTool.set(r.tool, (byTool.get(r.tool) ?? 0) + r.prompts);
  const split = [...byTool.entries()]
    .filter(([, p]) => p > 0)
    .map(([tool, p]) => ({ tool, prompts: p, share: prompts ? p / prompts : 0 }))
    .sort((a, b) => b.prompts - a.prompts);

  const withHours = inRange.filter((r) => r.hours?.length === 24);
  const hours = withHours.length
    ? Array.from({ length: 24 }, (_, h) => sum(withHours.map((r) => r.hours![h])))
    : null;
  const peakHour = hours && sum(hours) > 0 ? hours.indexOf(Math.max(...hours)) : null;

  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  for (const r of inRange) weekdays[weekdayIndex(parseDay(r.d))] += r.prompts;

  const projectMap = new Map<string, { prompts: number; tool: ToolId }>();
  const modelMap = new Map<string, number>();
  for (const r of inRange) {
    for (const [name, n] of Object.entries(r.projects)) {
      const k = `${r.tool}\u0000${name}`;
      const cur = projectMap.get(k);
      projectMap.set(k, { prompts: (cur?.prompts ?? 0) + n, tool: r.tool });
    }
    for (const [name, n] of Object.entries(r.models))
      modelMap.set(name, (modelMap.get(name) ?? 0) + n);
  }
  const projects = [...projectMap.entries()]
    .map(([k, v]) => ({ name: k.split("\u0000")[1], ...v }))
    .sort((a, b) => b.prompts - a.prompts)
    .slice(0, 6);
  const models = [...modelMap.entries()]
    .map(([name, replies]) => ({ name, replies }))
    .sort((a, b) => b.replies - a.replies)
    .slice(0, 5);

  const busiest = dayTotals.reduce<{ d: string; total: number } | null>(
    (best, x) => (x.total > (best?.total ?? 0) ? x : best),
    null,
  );

  const st = streaks(byDay, today);
  const longestInPeriod = longestRun(range.days, (d) => st.active.has(d));

  const promptsPerSession = sessions ? prompts / sessions : 0;
  const base = {
    range,
    elapsed: elapsed.length,
    activeDays: marks.length,
    marks,
    prompts,
    sessions,
    promptsPerSession,
    tokens: { input, output, cache, total, exactShare: total ? exactTotal / total : 0 },
    prev: {
      activeDays: prevTotals.active,
      elapsed: prevDays.length,
      prompts: prevTotals.prompts,
      promptsPerSession: prevTotals.pps,
    },
    streak: { current: st.current, longest: st.longest, longestInPeriod },
    buckets: buildBuckets(range, byDay, todayKey),
    dayTotals,
    split,
    hours,
    peakHour,
    weekdays,
    projects,
    models,
    busiestDay: busiest ? { d: busiest.d, prompts: busiest.total } : null,
    tools: split.map((x) => x.tool),
    value: periodValue(inRange, range.period),
  };

  return {
    ...base,
    insights: buildInsights(base, records, prevDays),
    archetype: archetypeFor(base),
  };
}

function buildInsights(
  s: Omit<PeriodStats, "insights" | "archetype">,
  records: DayRecord[],
  prevDays: string[],
): string[] {
  const out: string[] = [];
  if (s.prompts === 0) return out;

  const { promptsPerSession: now } = s;
  const before = s.prev.promptsPerSession;
  if (before > 0 && Math.abs(now - before) / before >= 0.1) {
    out.push(
      now < before
        ? `Your sessions got shorter: ${now.toFixed(1)} prompts per session, down from ${before.toFixed(1)}.`
        : `Your sessions got longer: ${now.toFixed(1)} prompts per session, up from ${before.toFixed(1)}.`,
    );
  }

  if (s.split.length > 1 && prevDays.length) {
    const top = s.split[0];
    const prevSet = new Set(prevDays);
    const prev = records.filter((r) => prevSet.has(r.d));
    const prevTotal = sum(prev.map((r) => r.prompts));
    const prevTop = sum(prev.filter((r) => r.tool === top.tool).map((r) => r.prompts));
    if (prevTotal > 0) {
      const was = prevTop / prevTotal;
      if (Math.abs(top.share - was) >= 0.08) {
        out.push(
          `${TOOLS[top.tool].name} took ${formatPct(top.share)} of your prompts, ${
            top.share > was ? "up" : "down"
          } from ${formatPct(was)}.`,
        );
      }
    }
  }

  if (s.range.period !== "week" && s.elapsed >= 14) {
    const avg = sum(s.weekdays) / 7;
    const min = Math.min(...s.weekdays);
    const max = Math.max(...s.weekdays);
    if (avg > 0 && min < avg * 0.6) {
      out.push(`${WEEKDAYS[s.weekdays.indexOf(min)]}s are your quiet day.`);
    } else if (avg > 0 && max > avg * 1.4) {
      out.push(`${WEEKDAYS[s.weekdays.indexOf(max)]}s are your busiest day.`);
    }
  }

  if (s.hours && s.peakHour !== null) {
    const late = sum([22, 23, 0, 1, 2, 3].map((h) => s.hours![h])) / Math.max(1, sum(s.hours));
    out.push(
      late >= 0.25
        ? `${formatPct(late)} of your prompts came after 10 pm. Peak hour: ${formatHour(s.peakHour)}.`
        : `You're most active around ${formatHour(s.peakHour)}.`,
    );
  }

  if (s.busiestDay && s.range.period !== "week") {
    out.push(
      `Your busiest day was ${formatDay(s.busiestDay.d)}, with ${formatInt(s.busiestDay.prompts)} prompts.`,
    );
  }

  if (s.streak.longestInPeriod >= 5) {
    out.push(`Longest run ${s.range.noun}: ${s.streak.longestInPeriod} days in a row.`);
  }

  return out.slice(0, 5);
}

/** The headline sentence under the active-days count. */
export function headline(s: PeriodStats): string {
  if (s.activeDays === 0) return `No AI activity ${s.range.noun} yet.`;
  const diff = s.activeDays - s.prev.activeDays;
  if (s.prev.activeDays === 0)
    return `You used AI on ${s.activeDays} of ${s.elapsed} days ${s.range.noun}.`;
  if (diff === 0) return `Same as the period before, on ${s.elapsed} days so far.`;
  return `${Math.abs(diff)} ${diff > 0 ? "more" : "fewer"} than the same stretch of the period before.`;
}
