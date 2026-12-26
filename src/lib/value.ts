import { totalTokens, usageCost } from "./pricing";
import type { DayRecord } from "./types";

export type ApiValue = {
  /** Dollars at API list price, for the days that have per-model usage. */
  dollars: number;
  /** Tokens that were priced. */
  pricedTokens: number;
  /** Models we have no price for (their tokens aren't in `dollars`). */
  unpriced: string[];
  /** Coding-agent days imported without per-model usage (old v1 imports). */
  daysWithoutUsage: number;
};

/** What these days would have cost on pay-as-you-go API pricing. */
export function apiValue(records: DayRecord[]): ApiValue {
  let dollars = 0;
  let pricedTokens = 0;
  const unpriced = new Set<string>();
  let daysWithoutUsage = 0;
  for (const r of records) {
    if (!r.usage) {
      if (r.exact && r.prompts > 0) daysWithoutUsage++;
      continue;
    }
    for (const [model, u] of Object.entries(r.usage)) {
      const c = usageCost(model, u);
      if (c === null) unpriced.add(model);
      else {
        dollars += c;
        pricedTokens += totalTokens(u);
      }
    }
  }
  return { dollars, pricedTokens, unpriced: [...unpriced], daysWithoutUsage };
}

export type PeriodValue = ApiValue & {
  /**
   * How many months of a subscription to compare with: a week is 7/30.44 of a
   * month, a month is 1, and a year counts only the months that have priced
   * usage. When some active days have lost their token counts, only the days
   * that still have them are charged for.
   */
  planMonths: number;
  /** Days the dollars cover, when that's less than the period. Null when it's all of it. */
  coveredDays: number | null;
  /** First and last of those days, YYYY-MM-DD. */
  coveredSpan: [string, string] | null;
};

const MONTH_DAYS = 30.44;
const dayNumber = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86_400_000);

/**
 * Calendar days with full token counts. Idle days between two priced days
 * count, since a plan is paid for on those too; a day that lost its tokens
 * ends the stretch.
 */
function coverage(agentDays: DayRecord[]): {
  days: number;
  gaps: boolean;
  span: [string, string] | null;
} {
  const byDay = new Map<string, boolean>();
  for (const r of agentDays) {
    byDay.set(r.d, (byDay.get(r.d) ?? true) && Boolean(r.usage) && !r.partial);
  }
  let days = 0;
  let gaps = false;
  let span: [string, string] | null = null;
  let start: number | null = null;
  let last = 0;
  const close = () => {
    if (start !== null) days += last - start + 1;
    start = null;
  };
  for (const [d, priced] of [...byDay].sort(([a], [b]) => a.localeCompare(b))) {
    if (!priced) {
      gaps = true;
      close();
      continue;
    }
    last = dayNumber(d);
    span = [span ? span[0] : d, d];
    start ??= last;
  }
  close();
  return { days, gaps, span };
}

export function periodValue(inRange: DayRecord[], period: "week" | "month" | "year"): PeriodValue {
  // Leftover tokens from a mostly deleted day would skew the comparison.
  const full = inRange.filter((r) => !r.partial);
  const v = apiValue(full);
  const daysWithoutUsage = v.daysWithoutUsage + (inRange.length - full.length);

  let planMonths = 0;
  if (period === "week") planMonths = 7 / MONTH_DAYS;
  else if (period === "month") planMonths = 1;
  else planMonths = new Set(full.filter((r) => r.usage).map((r) => r.d.slice(0, 7))).size;

  const covered = coverage(inRange.filter((r) => r.exact && (r.prompts > 0 || r.usage)));
  if (covered.gaps) planMonths = Math.min(planMonths, covered.days / MONTH_DAYS);
  return {
    ...v,
    daysWithoutUsage,
    planMonths,
    coveredDays: covered.gaps ? covered.days : null,
    coveredSpan: covered.gaps ? covered.span : null,
  };
}

export type PlanVerdict = {
  planCost: number;
  /** API value divided by what the plan cost over the period. */
  multiple: number;
  /** "plan" when the subscription was the better deal, "api" when pay-as-you-go was. */
  better: "plan" | "api";
};

export function planVerdict(value: PeriodValue, monthlyPlan: number | null): PlanVerdict | null {
  if (!monthlyPlan || value.planMonths === 0 || value.dollars <= 0) return null;
  const planCost = monthlyPlan * value.planMonths;
  const multiple = value.dollars / planCost;
  return { planCost, multiple, better: multiple >= 1 ? "plan" : "api" };
}
