import { parseAgentJson } from "./agent-import";
import type { ModelUsage } from "./pricing";
import { recordKey, type DayRecord } from "./types";

/** A computer that sends its totals to the account. */
export type Computer = {
  id: string;
  name: string;
  /** Whether folder names are stored. */
  folders: boolean;
  since: string;
  /** When it last sent something, or null. */
  synced: string | null;
};

/** What this browser keeps of the account's stats, so they also open offline. */
export type Synced = { user: string; computers: Computer[]; records: DayRecord[] };

function addCounts(a: Record<string, number>, b: Record<string, number>) {
  const out = { ...a };
  for (const [name, n] of Object.entries(b)) out[name] = (out[name] ?? 0) + n;
  return out;
}

function addUsage(a: Record<string, ModelUsage>, b: Record<string, ModelUsage>) {
  const out = { ...a };
  for (const [model, u] of Object.entries(b)) {
    const o = out[model];
    out[model] = o
      ? {
          n: o.n + u.n,
          in: o.in + u.in,
          out: o.out + u.out,
          cw5: o.cw5 + u.cw5,
          cw1: o.cw1 + u.cw1,
          cr: o.cr + u.cr,
        }
      : u;
  }
  return out;
}

const complete = (r: DayRecord) => Boolean(r.usage) && !r.partial;

/**
 * The same tool and day on two computers. Unlike mergeDay these really are
 * added up. Leftover tokens are never priced, so when only one computer still
 * has its full logs, the dollars are that computer's alone.
 */
export function addDay(a: DayRecord, b: DayRecord): DayRecord {
  const full = [a, b].filter(complete);
  const priced = full.length ? full : [a, b].filter((r) => r.usage);
  return {
    tool: a.tool,
    d: a.d,
    prompts: a.prompts + b.prompts,
    sessions: a.sessions + b.sessions,
    tokens: {
      input: a.tokens.input + b.tokens.input,
      output: a.tokens.output + b.tokens.output,
      cache: a.tokens.cache + b.tokens.cache,
    },
    exact: a.exact && b.exact,
    models: addCounts(a.models, b.models),
    projects: addCounts(a.projects, b.projects),
    hours: a.hours && b.hours ? a.hours.map((n, i) => n + b.hours![i]) : (a.hours ?? b.hours),
    usage: priced.length ? priced.map((r) => r.usage!).reduce(addUsage) : undefined,
    ...(!full.length && (a.partial || b.partial) ? { partial: true } : {}),
  };
}

/**
 * Turns what the account has into one record per tool and day. Every day goes
 * through the same strict check as an import, and one that fails is left out.
 */
export function recordsFrom(days: { tool: unknown; day: unknown }[]): DayRecord[] {
  const records = new Map<string, DayRecord>();
  for (const { tool, day } of days) {
    const result = parseAgentJson({ tokai: 2, tool, days: [day] });
    if (!result.ok) continue;
    const [r] = result.value.records;
    const other = records.get(recordKey(r));
    records.set(recordKey(r), other ? addDay(other, r) : r);
  }
  return [...records.values()];
}
