import { FAST_SUFFIX, type ModelUsage } from "../../src/lib/pricing";
import { localDayHour } from "../../src/lib/local-time";
import type { DayV2 } from "../../src/lib/payload";

/**
 * Turns Claude Code log events into daily totals. Pure: give it parsed JSONL
 * events, get days back. Never returns or keeps message text.
 *
 * Verified against real logs on 2026-11-28 (Claude Code writing
 * ~/.claude/projects/<project>/<session>.jsonl):
 * - Assistant lines: message.id, message.model, message.usage {input_tokens,
 *   output_tokens, cache_creation_input_tokens, cache_read_input_tokens,
 *   cache_creation {ephemeral_5m_input_tokens, ephemeral_1h_input_tokens},
 *   speed}, plus requestId, timestamp, sessionId, cwd, isSidechain.
 * - Streamed replies repeat the same message.id + requestId with the same
 *   usage, so each pair is counted once.
 * - User lines: message.content is a string (typed or pasted) or an array.
 *   Arrays of only tool_result blocks are tool output, not prompts. Strings
 *   wrapped in Claude Code's own tags (slash commands, shell mode, task
 *   notifications) aren't prompts either.
 * - isMeta, isSidechain (subagents) and isCompactSummary lines aren't typed by
 *   the person. Subagent replies still cost tokens, so their usage counts.
 */

const NOT_PROMPT_TAGS = [
  "command-name",
  "command-message",
  "command-args",
  "local-command-stdout",
  "local-command-stderr",
  "local-command-caveat",
  "bash-input",
  "bash-stdout",
  "bash-stderr",
  "task-notification",
  "system-reminder",
  "user-prompt-submit-hook",
];
const NOT_PROMPT = new RegExp(`^\\s*<(${NOT_PROMPT_TAGS.join("|")})[\\s>]`);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function isPrompt(event: Obj): boolean {
  if (event.type !== "user" || event.isMeta || event.isSidechain || event.isCompactSummary) {
    return false;
  }
  const message = event.message;
  if (!isObj(message)) return false;
  const content = message.content;
  if (typeof content === "string") return content.trim().length > 0 && !NOT_PROMPT.test(content);
  if (Array.isArray(content)) {
    return content.some(
      (block) => isObj(block) && block.type !== "tool_result" && block.type !== "tool_reference",
    );
  }
  return false;
}

/** Short label from a working directory: its last folder name, cleaned. */
export function projectName(cwd: string): string | null {
  const parts = cwd.split(/[\\/]+/).filter(Boolean);
  const last = parts[parts.length - 1];
  if (!last) return null;
  const clean = last
    .replace(/[^\p{L}\p{N} ._\-@+()#:]/gu, "-")
    .trim()
    .slice(0, 64);
  return clean || null;
}

type Day = DayV2 & { sessionIds: Set<string> };

function emptyDay(d: string): Day {
  return {
    d,
    prompts: 0,
    sessions: 0,
    in: 0,
    out: 0,
    cw: 0,
    cr: 0,
    models: {},
    projects: {},
    h: Array(24).fill(0),
    sessionIds: new Set(),
  };
}

export type Aggregator = {
  add(event: unknown): void;
  result(): DayV2[];
};

export function createClaudeCodeAggregator(options: { timeZone: string }): Aggregator {
  const local = localDayHour(options.timeZone);
  const toLocal = (ts: string) => local(Date.parse(ts));
  const days = new Map<string, Day>();
  // First sighting of each reply wins: streamed copies carry the same usage.
  const replies = new Map<string, { d: string; model: string; u: ModelUsage }>();

  const day = (d: string) => {
    let x = days.get(d);
    if (!x) days.set(d, (x = emptyDay(d)));
    return x;
  };

  return {
    add(event) {
      if (!isObj(event)) return;
      const when = toLocal(str(event.timestamp));
      if (!when) return;

      if (isPrompt(event)) {
        const x = day(when.d);
        x.prompts++;
        x.h[when.h]++;
        const session = str(event.sessionId);
        if (session) x.sessionIds.add(session);
        const project = projectName(str(event.cwd));
        if (project) x.projects[project] = (x.projects[project] ?? 0) + 1;
        return;
      }

      if (event.type !== "assistant" || !isObj(event.message)) return;
      const message = event.message;
      const usage = message.usage;
      const model = str(message.model);
      if (!isObj(usage) || !model || model === "<synthetic>") return;

      const id = str(message.id) || str(event.uuid);
      if (!id) return;
      const key = `${id}|${str(event.requestId)}`;
      if (replies.has(key)) return;

      const split = isObj(usage.cache_creation) ? usage.cache_creation : null;
      const writes = num(usage.cache_creation_input_tokens);
      let cw1 = split ? num(split.ephemeral_1h_input_tokens) : 0;
      let cw5 = split ? num(split.ephemeral_5m_input_tokens) : 0;
      // No TTL split (older logs): treat all writes as 5-minute, the default.
      if (cw1 + cw5 === 0 && writes > 0) cw5 = writes;
      if (cw1 + cw5 > writes && writes > 0) cw1 = Math.max(0, writes - cw5);

      const fast = usage.speed === "fast";
      replies.set(key, {
        d: when.d,
        model: fast ? model + FAST_SUFFIX : model,
        u: {
          n: 1,
          in: num(usage.input_tokens),
          out: num(usage.output_tokens),
          cw5,
          cw1,
          cr: num(usage.cache_read_input_tokens),
        },
      });
    },

    result() {
      for (const r of replies.values()) {
        const x = day(r.d);
        x.in += r.u.in;
        x.out += r.u.out;
        x.cw += r.u.cw5 + r.u.cw1;
        x.cr += r.u.cr;
        const m = (x.models[r.model] ??= { n: 0, in: 0, out: 0, cw5: 0, cw1: 0, cr: 0 });
        m.n += 1;
        m.in += r.u.in;
        m.out += r.u.out;
        m.cw5 += r.u.cw5;
        m.cw1 += r.u.cw1;
        m.cr += r.u.cr;
      }
      return [...days.values()]
        .sort((a, b) => a.d.localeCompare(b.d))
        .map(({ sessionIds, ...rest }) => ({ ...rest, sessions: sessionIds.size }));
    },
  };
}

export function aggregateClaudeCode(events: Iterable<unknown>, options: { timeZone: string }) {
  const agg = createClaudeCodeAggregator(options);
  for (const e of events) agg.add(e);
  return agg.result();
}
