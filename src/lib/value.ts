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
   * How many months of a subscription this period stands for: a week is
   * 7/30.44 of a month, a month is 1, and a year counts only the months that
   * have priced usage (so three months of history isn't held against twelve
   * months of fees).
   */
  planMonths: number;
};

export function periodValue(inRange: DayRecord[], period: "week" | "month" | "year"): PeriodValue {
  const v = apiValue(inRange);
  let planMonths = 0;
  if (period === "week") planMonths = 7 / 30.44;
  else if (period === "month") planMonths = 1;
  else planMonths = new Set(inRange.filter((r) => r.usage).map((r) => r.d.slice(0, 7))).size;
  return { ...v, planMonths };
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
