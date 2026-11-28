const int = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export const formatInt = (n: number) => int.format(Math.round(n));

/** 1.2M, 34K. Keeps small numbers exact. */
export const formatCompact = (n: number) => (n < 10_000 ? formatInt(n) : compact.format(n));

export const formatPct = (share: number) => `${Math.round(share * 100)}%`;

export function plural(n: number, one: string, many = `${one}s`) {
  return `${formatInt(n)} ${n === 1 ? one : many}`;
}
