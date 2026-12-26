import { localDayHour } from "../../src/lib/local-time";
import type { DayV2 } from "../../src/lib/payload";
import { projectName } from "./claude-code";

/**
 * Days from Claude Code's prompt history, ~/.claude/history.jsonl. Claude Code
 * deletes session logs after 30 days by default but keeps this file, so it's
 * where the rest of the year comes from. It has no token counts.
 *
 * Verified against a real file on 2026-12-26: one JSON object per line with
 * display (what was typed), timestamp (milliseconds), project (full path),
 * sessionId and pastedContents. Compared with session logs for the same
 * December days, prompt counts matched on 11 of 14 and were one apart on 3.
 *
 * `display` is only looked at to skip slash commands and shell mode (!), which
 * aren't prompts in the session logs either. It is never kept or returned.
 */

type Obj = Record<string, unknown>;

/** "/clear" and "/model opus" are commands; "/Users/me/file.ts is broken" is a prompt. */
const COMMAND = /^\s*(!|\/[\w:.-]+(\s|$))/;

export function createHistoryAggregator(options: { timeZone: string }) {
  const local = localDayHour(options.timeZone);
  const days = new Map<string, DayV2 & { ids: Set<string> }>();

  return {
    add(entry: unknown) {
      if (typeof entry !== "object" || entry === null) return;
      const { display, timestamp, project, sessionId } = entry as Obj;
      if (typeof display !== "string" || !display.trim() || COMMAND.test(display)) return;
      const when = typeof timestamp === "number" ? local(timestamp) : null;
      if (!when) return;

      let x = days.get(when.d);
      if (!x) {
        x = {
          d: when.d,
          prompts: 0,
          sessions: 0,
          in: 0,
          out: 0,
          cw: 0,
          cr: 0,
          models: {},
          projects: {},
          h: Array(24).fill(0),
          ids: new Set(),
        };
        days.set(when.d, x);
      }
      x.prompts++;
      x.h[when.h]++;
      if (typeof sessionId === "string" && sessionId) x.ids.add(sessionId);
      const name = typeof project === "string" ? projectName(project) : null;
      if (name) x.projects[name] = (x.projects[name] ?? 0) + 1;
    },

    result(): DayV2[] {
      return [...days.values()]
        .sort((a, b) => a.d.localeCompare(b.d))
        .map(({ ids, ...rest }) => ({ ...rest, sessions: ids.size }));
    },
  };
}

/**
 * Combines session-log days with prompt-history days. Tokens always come from
 * the logs. Prompts come from whichever source saw more, never the sum. A day
 * whose logs hold under half of its prompts is marked partial: its tokens are
 * leftovers, not a real total.
 */
export function mergeHistory(logs: DayV2[], history: DayV2[]): DayV2[] {
  const merged = new Map(logs.map((x) => [x.d, x]));
  for (const h of history) {
    const log = merged.get(h.d);
    if (!log) {
      merged.set(h.d, h);
      continue;
    }
    if (h.prompts <= log.prompts) continue;
    merged.set(h.d, {
      ...log,
      prompts: h.prompts,
      sessions: Math.max(log.sessions, h.sessions),
      projects: h.projects,
      h: h.h,
      ...(log.prompts < h.prompts / 2 ? { partial: true } : {}),
    });
  }
  return [...merged.values()].sort((a, b) => a.d.localeCompare(b.d));
}
