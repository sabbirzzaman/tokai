import type { PeriodStats } from "./stats";
import { TOOL_IDS, type ToolId } from "./tools";
import { planVerdict } from "./value";

export const CARD_THEMES = ["ultra", "pop", "sun", "ink"] as const;
export type CardTheme = (typeof CARD_THEMES)[number];
export const CARD_FORMATS = { post: { w: 1080, h: 1350 }, story: { w: 1080, h: 1920 } } as const;
export type CardFormat = keyof typeof CARD_FORMATS;

/**
 * Everything the share card shows. Only aggregate numbers the person has
 * already seen on the dashboard: no project names, chat titles or content.
 */
export type CardData = {
  title: string;
  heading: string;
  active: number;
  of: number;
  prompts: number;
  streak: number;
  tokens: number | null;
  peakHour: number | null;
  archetype: string | null;
  split: { tool: ToolId; share: number }[];
  /** Coding-agent usage at API list price, whole dollars. Null when hidden or none. */
  value: number | null;
  /** What the plan cost over the period, whole dollars. Null when not set or per-use. */
  planCost: number | null;
  sample: boolean;
};

export function cardData(
  stats: PeriodStats,
  opts: { tokens: boolean; sample: boolean; value?: boolean; plan?: number | null },
): CardData {
  const noun = { week: "week", month: "month", year: "year" }[stats.range.period];
  const showValue = (opts.value ?? true) && stats.value.dollars >= 1;
  const verdict = showValue ? planVerdict(stats.value, opts.plan ?? null) : null;
  return {
    title: stats.range.title,
    heading: `My ${noun} with AI`,
    active: stats.activeDays,
    of: stats.elapsed,
    prompts: stats.prompts,
    streak: stats.streak.longestInPeriod,
    tokens: opts.tokens ? stats.tokens.total : null,
    peakHour: stats.peakHour,
    archetype: stats.archetype?.name ?? null,
    split: stats.split.slice(0, 4).map((s) => ({ tool: s.tool, share: s.share })),
    value: showValue ? Math.round(stats.value.dollars) : null,
    planCost: verdict ? Math.max(1, Math.round(verdict.planCost)) : null,
    sample: opts.sample,
  };
}

export function cardQuery(d: CardData, theme: CardTheme, format: CardFormat): string {
  const q = new URLSearchParams({
    t: d.title,
    h: d.heading,
    a: String(d.active),
    of: String(d.of),
    p: String(d.prompts),
    s: String(d.streak),
    sp: d.split.map((x) => `${x.tool}:${Math.round(x.share * 100)}`).join(","),
    theme,
    fmt: format,
  });
  if (d.tokens !== null) q.set("tk", String(d.tokens));
  if (d.peakHour !== null) q.set("ph", String(d.peakHour));
  if (d.archetype) q.set("ar", d.archetype);
  if (d.value !== null) q.set("v", String(d.value));
  if (d.value !== null && d.planCost !== null) q.set("pc", String(d.planCost));
  if (d.sample) q.set("sample", "1");
  return q.toString();
}

const num = (v: string | null, max = 1e13) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n) : 0;
};
const text = (v: string | null, fallback: string) =>
  (v ?? fallback).replace(/[^\p{L}\p{N} .,'–-]/gu, "").slice(0, 40);

export function parseCardQuery(q: URLSearchParams): {
  data: CardData;
  theme: CardTheme;
  format: CardFormat;
} {
  const theme = (CARD_THEMES as readonly string[]).includes(q.get("theme") ?? "")
    ? (q.get("theme") as CardTheme)
    : "ultra";
  const format: CardFormat = q.get("fmt") === "story" ? "story" : "post";
  const split = (q.get("sp") ?? "")
    .split(",")
    .map((pair) => pair.split(":"))
    .filter(([tool]) => (TOOL_IDS as readonly string[]).includes(tool))
    .slice(0, 4)
    .map(([tool, pct]) => ({ tool: tool as ToolId, share: num(pct, 100) / 100 }));
  const ph = q.get("ph");
  return {
    theme,
    format,
    data: {
      title: text(q.get("t"), ""),
      heading: text(q.get("h"), "My month with AI"),
      active: num(q.get("a"), 366),
      of: num(q.get("of"), 366),
      prompts: num(q.get("p")),
      streak: num(q.get("s"), 366),
      tokens: q.has("tk") ? num(q.get("tk")) : null,
      peakHour: ph !== null && ph !== "" ? num(ph, 23) : null,
      archetype: q.get("ar") ? text(q.get("ar"), "") : null,
      split,
      value: q.has("v") ? num(q.get("v"), 1e8) : null,
      planCost: q.has("v") && q.has("pc") ? num(q.get("pc"), 1e7) || null : null,
      sample: q.get("sample") === "1",
    },
  };
}
