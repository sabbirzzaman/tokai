import { recordKey, type DayRecord } from "./types";

const tokenTotal = (r: DayRecord) => r.tokens.input + r.tokens.output + r.tokens.cache;

/** How good a day's token data is: full logs, leftovers, totals only, or none. */
function tokenRank(r: DayRecord): number {
  if (r.usage) return r.partial ? 2 : 3;
  return tokenTotal(r) > 0 ? 1 : 0;
}

/**
 * The same tool and day, imported again. Never adds the two together.
 *
 * Chat exports always hold the full history, so the new copy wins. Coding
 * agents delete old logs: a day imported in time can come back later with
 * fewer tokens, or none. So the better token data stays, and so does the
 * higher prompt count.
 */
export function mergeDay(old: DayRecord, next: DayRecord): DayRecord {
  if (!old.exact || !next.exact) return next;
  const byRank = tokenRank(old) - tokenRank(next);
  const keepTokens = byRank > 0 || (byRank === 0 && tokenTotal(old) > tokenTotal(next));
  const t = keepTokens ? old : next;
  const p = old.prompts > next.prompts ? old : next;
  const out = { ...p, tokens: t.tokens, models: t.models, usage: t.usage };
  if (t.partial) out.partial = true;
  else delete out.partial;
  return out;
}

/**
 * This browser's days and the account's. A day can be in both, usually from the
 * same computer, so the two are never added up: the better copy counts.
 */
export function withSynced(local: DayRecord[], synced: DayRecord[]): DayRecord[] {
  if (!synced.length) return local;
  const byKey = new Map(synced.map((r) => [recordKey(r), r]));
  for (const r of local) {
    const other = byKey.get(recordKey(r));
    byKey.set(recordKey(r), other ? mergeDay(other, r) : r);
  }
  return [...byKey.values()];
}
