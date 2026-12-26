import type { ModelUsage } from "./pricing";
import type { ToolId } from "./tools";

/**
 * One tool's activity on one local calendar day. This is the only shape TokAi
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
  /**
   * Exact tokens per model, split the way API pricing needs them. Only coding
   * agents imported with the CLI (or the v2 prompt) have it; it's what the
   * "API value" numbers are computed from.
   */
  usage?: Record<string, ModelUsage>;
  /** Most of this day's logs were already deleted, so its tokens are leftovers. */
  partial?: boolean;
};

export const recordKey = (r: Pick<DayRecord, "tool" | "d">) => `${r.tool}:${r.d}`;
