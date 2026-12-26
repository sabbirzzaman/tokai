/**
 * List API prices, used to show what coding-agent usage would have cost on
 * pay-as-you-go. Shared by the web app and the CLI, so keep it dependency-free.
 *
 * Prices change. Update this table and PRICES_AS_OF together, and never
 * present the result as a bill: it is "what this would cost at list price".
 *
 * Source: Anthropic model pricing, checked 2026-12-26. Cache writes are 1.25x
 * input for the 5-minute TTL and 2x for the 1-hour TTL. Fast mode is 2x.
 */

export const PRICES_AS_OF = "2026-12-26";

/** US dollars per million tokens. */
export type Price = { input: number; output: number; cacheRead: number };

const p = (input: number, output: number, cacheRead = input * 0.1): Price => ({
  input,
  output,
  cacheRead,
});

const PRICES: Record<string, Price> = {
  "claude-fable-5-2": p(8, 40, 0.2),
  "claude-mythos-5-2": p(8, 40, 0.2),
  "claude-fable-5-1": p(10, 50, 0.25),
  "claude-mythos-5-1": p(10, 50, 0.25),
  "claude-fable-5": p(10, 50, 1),
  "claude-mythos-5": p(10, 50, 1),
  "claude-opus-5-6": p(4, 20, 0.2),
  "claude-opus-5-5": p(4, 20, 0.2),
  "claude-opus-5": p(5, 25),
  "claude-opus-4-8": p(5, 25),
  "claude-opus-4-7": p(5, 25),
  "claude-opus-4-6": p(5, 25),
  "claude-opus-4-5": p(5, 25),
  "claude-opus-4-1": p(15, 75),
  "claude-opus-4": p(15, 75),
  "claude-sonnet-5-6": p(2, 10, 0.1),
  "claude-sonnet-5-5": p(2, 10, 0.1),
  "claude-sonnet-5": p(2, 10),
  "claude-sonnet-4-6": p(3, 15),
  "claude-sonnet-4-5": p(3, 15),
  "claude-sonnet-4": p(3, 15),
  "claude-3-7-sonnet": p(3, 15),
  // Haiku 5.5 doubles past 100K-token prompts. We price every request at the
  // short-prompt rate, so Haiku-heavy usage reads low.
  "claude-haiku-5-5": p(0.1, 0.5, 0.01),
  "claude-haiku-4-5": p(1, 5),
  "claude-3-5-haiku": p(0.8, 4),
};

/** Suffix the CLI adds to a model name for requests served in fast mode. */
export const FAST_SUFFIX = " fast";

/** Tokens one model used, as the CLI reports them. */
export type ModelUsage = {
  /** Unique assistant replies. */
  n: number;
  in: number;
  out: number;
  /** Cache writes, 5-minute TTL. */
  cw5: number;
  /** Cache writes, 1-hour TTL. */
  cw1: number;
  cr: number;
};

export function priceFor(model: string): { price: Price; multiplier: number } | null {
  let name = model.trim().toLowerCase();
  let multiplier = 1;
  if (name.endsWith(FAST_SUFFIX)) {
    name = name.slice(0, -FAST_SUFFIX.length);
    multiplier = 2;
  }
  // Older ids carry a release date: claude-sonnet-4-5-20250929.
  name = name.replace(/-\d{8}$/, "").replace(/@\d{8}$/, "");
  const price = PRICES[name];
  return price ? { price, multiplier } : null;
}

/** Dollars for one model's usage, or null when the model isn't in the table. */
export function usageCost(model: string, u: ModelUsage): number | null {
  const found = priceFor(model);
  if (!found) return null;
  const { price, multiplier } = found;
  const dollars =
    u.in * price.input +
    u.out * price.output +
    u.cw5 * price.input * 1.25 +
    u.cw1 * price.input * 2 +
    u.cr * price.cacheRead;
  return (dollars / 1_000_000) * multiplier;
}

export const totalTokens = (u: ModelUsage) => u.in + u.out + u.cw5 + u.cw1 + u.cr;

/**
 * Monthly subscription presets for the plan picker. Plan names and prices
 * change often, so the picker always lets people type their own amount.
 */
export const PLAN_PRESETS = [
  { id: "20", label: "$20 a month", monthly: 20 },
  { id: "100", label: "$100 a month", monthly: 100 },
  { id: "200", label: "$200 a month", monthly: 200 },
] as const;

const usd0 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const usd2 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

/** $2,340 for big amounts, $4.20 for small ones. */
export const formatUsd = (n: number) => (Math.abs(n) >= 100 ? usd0.format(n) : usd2.format(n));
