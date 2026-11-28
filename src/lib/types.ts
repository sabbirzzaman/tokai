import type { ToolId } from "./tools";

/**
 * One tool's activity on one local calendar day. This is the only shape Tally
 * stores: aggregate numbers, never message content. Dedupe key: tool + day.
 */
export type DayRecord = {
  tool: ToolId;
  /** Local date, YYYY-MM-DD. */
  d: string;
  prompts: number;
  sessions: number;
  tokens: { input: number; output: number; cache: number };
  /** false = tokens estimated from text length. */
  exact: boolean;
  /** Assistant replies per model. */
  models: Record<string, number>;
  /** Prompts per project folder (coding tools) or chat title (chat apps). */
  projects: Record<string, number>;
  /** Prompts per local hour, 24 values. Missing when the source has no times. */
  hours?: number[];
};

export const recordKey = (r: Pick<DayRecord, "tool" | "d">) => `${r.tool}:${r.d}`;
