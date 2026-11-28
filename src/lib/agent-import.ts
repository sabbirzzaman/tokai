import { z } from "zod";
import { TOOLS, type ToolId } from "./tools";
import type { DayRecord } from "./types";

/**
 * The coding-agent prompt returns pre-aggregated daily numbers. This schema is
 * deliberately strict: unknown fields are rejected, and names (models,
 * projects) are short single-line labels, so message text, code or file
 * contents can't slip through.
 */

const count = z.number().int().nonnegative().max(1e13);

// A short label: letters, numbers and simple punctuation, no newlines or paths.
const label = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[\p{L}\p{N} ._\-@+()#:]+$/u, "Names can only contain short labels");

const counts = z
  .record(label, count)
  .refine((r) => Object.keys(r).length <= 200, "Too many names in one day");

const day = z
  .object({
    d: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Dates must look like 2026-11-28"),
    prompts: count,
    sessions: count,
    in: count,
    out: count,
    cache: count,
    models: counts.default({}),
    projects: counts.default({}),
    h: z.array(count).length(24).optional(),
  })
  .strict();

const payload = z
  .object({
    tally: z.literal(1),
    tool: z.enum(["claude-code", "codex", "gemini-cli", "cursor", "copilot"]),
    tz: z.string().max(64).optional(),
    days: z.array(day).min(1, "The block has no days in it").max(5000),
  })
  .strict();

export type AgentImport = {
  tool: ToolId;
  records: DayRecord[];
  summary: {
    days: number;
    prompts: number;
    sessions: number;
    tokens: number;
    first: string;
    last: string;
  };
};

export type ImportResult = { ok: true; value: AgentImport } | { ok: false; error: string };

/** Accepts the raw paste: with or without code fences or a sentence around it. */
export function parseAgentPaste(text: string, expectedTool?: ToolId): ImportResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: "Paste the JSON block your agent wrote." };

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end <= start) {
    return {
      ok: false,
      error: 'That doesn\'t contain a JSON block. It should start with {"tally":1.',
    };
  }

  let json: unknown;
  try {
    json = JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return {
      ok: false,
      error:
        "The JSON is cut off or malformed. Ask your agent to save it to a file and drop the file here instead.",
    };
  }

  const parsed = payload.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue.path.length ? ` (at ${issue.path.join(".")})` : "";
    if (issue.code === "unrecognized_keys") {
      return {
        ok: false,
        error: `Tally only accepts numbers, so it rejected extra fields: ${issue.keys.join(", ")}${where}.`,
      };
    }
    return { ok: false, error: `${issue.message}${where}.` };
  }

  const { tool, days } = parsed.data;
  if (expectedTool && tool !== expectedTool) {
    return {
      ok: false,
      error: `This block is from ${TOOLS[tool].name}, not ${TOOLS[expectedTool].name}. Switch tools above to import it.`,
    };
  }

  const merged = new Map<string, DayRecord>();
  for (const x of days) {
    // The same day twice in one paste: the later one wins, never a sum.
    merged.set(x.d, {
      tool,
      d: x.d,
      prompts: x.prompts,
      sessions: x.sessions,
      tokens: { input: x.in, output: x.out, cache: x.cache },
      exact: TOOLS[tool].accuracy === "exact",
      models: x.models,
      projects: x.projects,
      hours: x.h,
    });
  }
  const records = [...merged.values()].sort((a, b) => a.d.localeCompare(b.d));

  return {
    ok: true,
    value: {
      tool,
      records,
      summary: {
        days: records.length,
        prompts: records.reduce((s, r) => s + r.prompts, 0),
        sessions: records.reduce((s, r) => s + r.sessions, 0),
        tokens: records.reduce((s, r) => s + r.tokens.input + r.tokens.output + r.tokens.cache, 0),
        first: records[0].d,
        last: records[records.length - 1].d,
      },
    },
  };
}
