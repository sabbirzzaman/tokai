import { z } from "zod";
import type { ModelUsage } from "./pricing";
import { TOOLS, type ToolId } from "./tools";
import type { DayRecord } from "./types";
import { apiValue } from "./value";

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

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Dates must look like 2026-11-28");
const hours = z.array(count).length(24);
const tools = z.enum(["claude-code", "codex", "gemini-cli", "cursor", "copilot"]);

const dayV1 = z
  .object({
    d: date,
    prompts: count,
    sessions: count,
    in: count,
    out: count,
    cache: count,
    models: counts.default({}),
    projects: counts.default({}),
    h: hours.optional(),
  })
  .strict();

const modelUsage = z
  .object({ n: count, in: count, out: count, cw5: count, cw1: count, cr: count })
  .strict();

const dayV2 = z
  .object({
    d: date,
    prompts: count,
    sessions: count,
    in: count,
    out: count,
    cw: count,
    cr: count,
    models: z
      .record(label, modelUsage)
      .refine((r) => Object.keys(r).length <= 50, "Too many models in one day")
      .default({}),
    projects: counts.default({}),
    h: hours.optional(),
    partial: z.boolean().optional(),
  })
  .strict();

const payload = z.discriminatedUnion("tokai", [
  z
    .object({
      tokai: z.literal(1),
      tool: tools,
      tz: z.string().max(64).optional(),
      days: z.array(dayV1).min(1, "The block has no days in it").max(5000),
    })
    .strict(),
  z
    .object({
      tokai: z.literal(2),
      tool: tools,
      tz: z.string().max(64).optional(),
      via: z.string().max(32).optional(),
      days: z.array(dayV2).min(1, "The block has no days in it").max(5000),
    })
    .strict(),
]);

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
    /** Dollars at API list price, or null when the block has no per-model usage. */
    value: number | null;
    /** Days the dollars cover. */
    pricedDays: number;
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
      error: 'That doesn\'t contain a JSON block. It should start with {"tokai":1.',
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
  return parseAgentJson(json, expectedTool);
}

/** Validates an already-parsed block, from a paste, a file or the CLI link. */
export function parseAgentJson(json: unknown, expectedTool?: ToolId): ImportResult {
  const parsed = payload.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue.path.length ? ` (at ${issue.path.join(".")})` : "";
    if (issue.code === "unrecognized_keys") {
      return {
        ok: false,
        error: `TokAi only accepts numbers, so it rejected extra fields: ${issue.keys.join(", ")}${where}.`,
      };
    }
    return { ok: false, error: `${issue.message}${where}.` };
  }

  const { tool } = parsed.data;
  if (expectedTool && tool !== expectedTool) {
    return {
      ok: false,
      error: `This block is from ${TOOLS[tool].name}, not ${TOOLS[expectedTool].name}. Switch tools above to import it.`,
    };
  }

  const exact = TOOLS[tool].accuracy === "exact";
  const merged = new Map<string, DayRecord>();
  // The same day twice in one block: the later one wins, never a sum.
  if (parsed.data.tokai === 1) {
    for (const x of parsed.data.days) {
      merged.set(x.d, {
        tool,
        d: x.d,
        prompts: x.prompts,
        sessions: x.sessions,
        tokens: { input: x.in, output: x.out, cache: x.cache },
        exact,
        models: x.models,
        projects: x.projects,
        hours: x.h,
      });
    }
  } else {
    for (const x of parsed.data.days) {
      const usage: Record<string, ModelUsage> = x.models;
      merged.set(x.d, {
        tool,
        d: x.d,
        prompts: x.prompts,
        sessions: x.sessions,
        tokens: { input: x.in, output: x.out, cache: x.cw + x.cr },
        exact,
        models: Object.fromEntries(Object.entries(usage).map(([m, u]) => [m, u.n])),
        projects: x.projects,
        hours: x.h,
        // A day known only from prompt history has no tokens to price.
        usage: Object.keys(usage).length ? usage : undefined,
        ...(x.partial ? { partial: true } : {}),
      });
    }
  }
  const records = [...merged.values()].sort((a, b) => a.d.localeCompare(b.d));
  return { ok: true, value: { tool, records, summary: summarize(records) } };
}

/** The numbers shown after an import, before anything is saved. */
export function summarize(records: DayRecord[]): AgentImport["summary"] {
  // Leftover tokens from a mostly deleted day aren't priced anywhere on the site.
  const priced = records.filter((r) => r.usage && !r.partial);
  return {
    days: records.length,
    prompts: records.reduce((s, r) => s + r.prompts, 0),
    sessions: records.reduce((s, r) => s + r.sessions, 0),
    tokens: records.reduce((s, r) => s + r.tokens.input + r.tokens.output + r.tokens.cache, 0),
    first: records[0]?.d ?? "",
    last: records[records.length - 1]?.d ?? "",
    value: priced.length ? apiValue(priced).dollars : null,
    pricedDays: priced.length,
  };
}
