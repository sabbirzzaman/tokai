import type { DayV2 } from "../../src/lib/payload";
import { totalTokens, usageCost } from "../../src/lib/pricing";

/** The totals the terminal shows. */
export function summarize(days: DayV2[]) {
  const unpriced = new Set<string>();
  let tokens = 0;
  let value = 0;
  for (const d of days) {
    for (const [model, u] of Object.entries(d.models)) {
      tokens += totalTokens(u);
      const c = usageCost(model, u);
      // Leftover tokens from a mostly deleted day aren't a real total.
      if (d.partial) continue;
      if (c === null) unpriced.add(model);
      else value += c;
    }
  }
  return {
    prompts: days.reduce((s, d) => s + d.prompts, 0),
    active: days.filter((d) => d.prompts > 0).length,
    withTokens: days.filter((d) => Object.keys(d.models).length > 0 && !d.partial).length,
    tokens,
    value,
    unpriced: [...unpriced],
  };
}
