import { localDayHour } from "../local-time";
import type { ToolId } from "../tools";
import type { DayRecord } from "../types";

/**
 * One chat message, reduced to what Tally counts. Readers produce these from
 * an export; message text is measured and dropped, never kept.
 */
export type ChatMessage = {
  /** Conversation id from the export. */
  conversation: string;
  /** Conversation title. Kept on this device only, as a "project" name. */
  title?: string;
  role: "user" | "assistant";
  /** Epoch milliseconds. */
  ts: number;
  /** Characters of text, for the token estimate. */
  chars: number;
  model?: string;
};

/** Text-only sources: about four characters per token (CLAUDE.md §3). */
export const estimateTokens = (chars: number) => Math.ceil(Math.max(0, chars) / 4);

const UNTITLED = "Untitled chat";

function cleanTitle(title: string | undefined): string {
  const t = (title ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  return t || UNTITLED;
}

/**
 * Daily totals from chat messages, in the given time zone. Prompts are the
 * person's messages; sessions are conversations with at least one prompt that
 * day; tokens are estimated from text length, so `exact` is false.
 */
export function aggregateChat(
  messages: Iterable<ChatMessage>,
  options: { tool: ToolId; timeZone: string },
): DayRecord[] {
  const toLocal = localDayHour(options.timeZone);
  const days = new Map<string, DayRecord & { convos: Set<string> }>();

  for (const m of messages) {
    const when = toLocal(m.ts);
    if (!when) continue;
    let day = days.get(when.d);
    if (!day) {
      day = {
        tool: options.tool,
        d: when.d,
        prompts: 0,
        sessions: 0,
        tokens: { input: 0, output: 0, cache: 0 },
        exact: false,
        models: {},
        projects: {},
        hours: Array(24).fill(0),
        convos: new Set(),
      };
      days.set(when.d, day);
    }
    const tokens = estimateTokens(m.chars);
    if (m.role === "user") {
      day.prompts++;
      day.hours![when.h]++;
      day.convos.add(m.conversation);
      day.tokens.input += tokens;
      const title = cleanTitle(m.title);
      day.projects[title] = (day.projects[title] ?? 0) + 1;
    } else {
      day.tokens.output += tokens;
      if (m.model) day.models[m.model] = (day.models[m.model] ?? 0) + 1;
    }
  }

  return [...days.values()]
    .sort((a, b) => a.d.localeCompare(b.d))
    .map(({ convos, ...day }) => ({ ...day, sessions: convos.size }));
}
