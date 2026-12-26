import type { ModelUsage } from "./pricing";

/**
 * The aggregate format coding agents hand to TokAi: daily numbers only.
 * Written by the `tokai` CLI (and by the copy-paste prompt as a fallback),
 * validated strictly by agent-import.ts. Dependency-free so the CLI can use it.
 *
 * v1: tokens as in / out / cache totals.
 * v2: adds cache writes and reads split apart, and tokens per model, which is
 *     what API-price estimates need.
 */

export type DayV2 = {
  /** Local date, YYYY-MM-DD. */
  d: string;
  prompts: number;
  sessions: number;
  in: number;
  out: number;
  /** Cache writes (both TTLs). */
  cw: number;
  /** Cache reads. */
  cr: number;
  /** Per model name. A " fast" suffix marks fast-mode requests. */
  models: Record<string, ModelUsage>;
  /** Prompts per project folder name. */
  projects: Record<string, number>;
  /** Prompts per local hour, 0 to 23. */
  h: number[];
  /** Most of this day's logs were already deleted, so its tokens are leftovers. */
  partial?: boolean;
};

export type PayloadV2 = {
  tokai: 2;
  tool: "claude-code" | "codex" | "gemini-cli" | "cursor" | "copilot";
  /** IANA time zone the days were counted in. */
  tz?: string;
  /** What produced it, e.g. "cli 0.1.0". */
  via?: string;
  days: DayV2[];
};

/** The URL fragment key the CLI uses to hand data to the /import page. */
export const IMPORT_HASH_KEY = "d";
