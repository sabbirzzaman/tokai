import type { ToolId } from "./tools";

export const AGENT_OUTPUT_FILE = "~/tokai-claude-code.json";

/**
 * The prompt people paste into their coding agent. The agent reads its own
 * local logs and writes back only daily numbers.
 *
 * Fallback for people who can't run the CLI. Keep its rules in step with
 * cli/src/claude-code.ts and cli/src/history.ts, which are the tested version.
 *
 * Claude Code log shape (verified against real logs 2026-11-28):
 * ~/.claude/projects/<project>/<session>.jsonl, one JSON event per line.
 * Assistant lines carry message.usage, message.model, message.id, requestId,
 * timestamp, sessionId and cwd. Streamed replies repeat lines.
 */
export const AGENT_PROMPTS: Partial<Record<ToolId, string>> = {
  "claude-code": `Count my Claude Code usage for TokAi. Numbers only.

Write and run a small script (don't read the files by hand) that goes through every .jsonl file under ~/.claude/projects/, including subfolders. Each line is one JSON event. Split files on "\\n" only.

Count per local calendar day (use my computer's time zone on each line's "timestamp"):
- prompts: lines with "type":"user" that I typed. Skip lines with "isMeta", "isSidechain" or "isCompactSummary" set to true. Skip lines where every message.content item is a tool_result. Skip string contents that start with one of these tags: <command-name>, <command-message>, <command-args>, <local-command-stdout>, <local-command-stderr>, <local-command-caveat>, <bash-input>, <bash-stdout>, <bash-stderr>, <task-notification>, <system-reminder>.
- sessions: distinct sessionId values that had at least one prompt.
- Token usage comes from "type":"assistant" lines' message.usage, including subagent (isSidechain) lines. Streamed replies repeat lines, so count each unique message.id + requestId pair once. Skip message.model "<synthetic>".
  in = input_tokens, out = output_tokens, cr = cache_read_input_tokens, cw = cache_creation_input_tokens.
- models: per message.model (add " fast" to the name when usage.speed is "fast"): n = unique replies, in, out, cr as above, cw5 = usage.cache_creation.ephemeral_5m_input_tokens, cw1 = usage.cache_creation.ephemeral_1h_input_tokens (if that split is missing, put all of cache_creation_input_tokens in cw5).
- projects: prompts per project, where the project is the last folder name of "cwd".
- h: 24 numbers, prompts in each local hour (0 to 23).

Older days: also read ~/.claude/history.jsonl if it exists. Each line has "display", "timestamp" (milliseconds), "project" (a path) and "sessionId". Count prompts, sessions, projects and h per day from it, skipping lines whose "display" is empty, starts with "!" or is a slash command like "/clear". For a day missing above, add it with zero tokens and empty "models". For a day in both, never add the two: if this file has more prompts, use its prompts, projects and h, keep the tokens from above, and add "partial":true if the count above was under half of it.

Privacy rules: never print, quote or summarize message text, code, file contents or full file paths. Only folder names and model names may appear.

Save the result to ${AGENT_OUTPUT_FILE} in exactly this shape, one entry per day that has any activity:
{"tokai":2,"tool":"claude-code","tz":"<my IANA time zone>","days":[{"d":"YYYY-MM-DD","prompts":0,"sessions":0,"in":0,"out":0,"cw":0,"cr":0,"models":{"model-name":{"n":0,"in":0,"out":0,"cw5":0,"cw1":0,"cr":0}},"projects":{"folder-name":0},"h":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}]}

Then reply with only the file path and the number of days it contains.`,
};

/**
 * Tools the `tokai` CLI can read. For these, the connect page leads with the
 * command and keeps the prompt as a fallback.
 */
export const CLI_TOOLS: readonly ToolId[] = ["claude-code"];

// Not on npm yet. `tokai` is taken there, so the package is `tokai-cli`.
export const CLI_COMMAND = "npx tokai-cli";
