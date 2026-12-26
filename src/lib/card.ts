import { formatHour } from "./dates";
import { formatCompact, formatInt } from "./format";
import { formatUsd } from "./pricing";
import type { PeriodStats } from "./stats";
import { TOOL_IDS, type ToolId } from "./tools";
import { planVerdict } from "./value";

/** The light of the sign on the card. */
export const CARD_LIGHTS = { pink: "#ff2b84", cyan: "#18b9f0", amber: "#ff9a1f" } as const;
export type CardLight = keyof typeof CARD_LIGHTS;

/** `inset` keeps the bottom of a story clear, where apps put their reply bar. */
export const CARD_FORMATS = {
  post: { w: 1080, h: 1350, top: 72, inset: 0 },
  story: { w: 1080, h: 1920, top: 250, inset: 230 },
} as const;
export type CardFormat = keyof typeof CARD_FORMATS;

/**
 * Everything the share card says. Only numbers the person has already seen on
 * the stats page: no project names, chat titles or content.
 */
export type CardData = {
  heading: string;
  archetype: string | null;
  /** The one big number, as a neon sign, and what it is. */
  sign: string;
  about: string;
  /** "2.5×" and what it's compared with. Null without a plan or when hidden. */
  multiple: { times: string; of: string } | null;
  stats: { n: string; label: string }[];
  /** Empty when there's only one AI. */
  split: { tool: ToolId; share: number }[];
  sample: boolean;
};

export function cardData(
  stats: PeriodStats,
  opts: { tokens: boolean; sample: boolean; value?: boolean; plan?: number | null },
): CardData {
  const { period, title } = stats.range;
  const name = period === "week" ? "week" : title.split(" ")[0];
  const { dollars, coveredDays } = stats.value;
  const money = (opts.value ?? true) && dollars >= 1;
  const verdict = money ? planVerdict(stats.value, opts.plan ?? null) : null;
  const days = (n: number) => `${formatInt(n)} ${n === 1 ? "day" : "days"}`;
  return {
    heading: `My ${name} with AI`,
    archetype: stats.archetype?.name ?? null,
    sign: money ? formatUsd(dollars) : formatInt(stats.activeDays),
    about: money
      ? // When some logs are gone, the dollars cover less than the days below them.
        `of AI coding at API prices${coveredDays === null ? "" : `, over ${days(coveredDays)}`}`
      : `active ${stats.activeDays === 1 ? "day" : "days"} out of ${formatInt(stats.elapsed)}`,
    multiple: verdict && {
      times: `${verdict.multiple >= 10 ? Math.round(verdict.multiple) : verdict.multiple.toFixed(1)}×`,
      of: `what I paid ($${formatInt(Math.max(1, Math.round(verdict.planCost)))})`,
    },
    stats: [
      ...(money
        ? [
            {
              n: `${formatInt(stats.activeDays)}/${formatInt(stats.elapsed)}`,
              label: "days active",
            },
          ]
        : []),
      { n: formatInt(stats.prompts), label: "prompts" },
      { n: formatInt(stats.streak.longestInPeriod), label: "day streak" },
      ...(opts.tokens && stats.tokens.total > 0
        ? [{ n: formatCompact(stats.tokens.total), label: "tokens" }]
        : []),
      ...(stats.peakHour === null ? [] : [{ n: formatHour(stats.peakHour), label: "peak hour" }]),
    ].slice(0, 4),
    split:
      stats.split.length < 2
        ? []
        : stats.split
            .slice(0, 4)
            .map(({ tool, share }) => ({ tool, share }))
            // The order the colors were checked in.
            .sort((a, b) => TOOL_IDS.indexOf(a.tool) - TOOL_IDS.indexOf(b.tool)),
    sample: opts.sample,
  };
}
