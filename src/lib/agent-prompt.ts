import type { ToolId } from "./tools";

export const AGENT_OUTPUT_FILE = "~/tally-claude-code.json";

/**
 * The prompt people paste into their coding agent. The agent reads its own
 * local logs and writes back only daily numbers.
 *
 * Claude Code log shape (verify against a real sample before changing):
 * ~/.claude/projects/<project>/<session>.jsonl, one JSON event per line.
 * Assistant lines carry message.usage, message.model, message.id, requestId,
 * timestamp, sessionId and cwd. Streamed replies repeat lines.
 */
export const AGENT_PROMPTS: Partial<Record<ToolId, string>> = {
  "claude-code": `Count my Claude Code usage for Tally. Numbers only.

Write and run a small script (don't read the files by hand) that goes through every .jsonl file under ~/.claude/projects/, including subfolders. Each line is one JSON event.

Count per local calendar day (use my computer's time zone on each line's "timestamp"):
- prompts: lines with "type":"user" that I typed. Skip lines where every message.content item is a tool_result, and skip "isMeta": true and "isSidechain": true lines.
- sessions: distinct sessionId values that had at least one prompt.
- in / out / cache: from assistant lines' message.usage. in = input_tokens, out = output_tokens, cache = cache_creation_input_tokens + cache_read_input_tokens. Streamed replies repeat lines, so count each unique message.id + requestId pair once.
- models: number of unique assistant replies per message.model. Skip "<synthetic>".
- projects: prompts per project, where the project is the last folder name of "cwd".
- h: 24 numbers, prompts in each local hour (0 to 23).

Privacy rules: never print, quote or summarize message text, code, file contents or full file paths. Only folder names and model names may appear.

Save the result to ${AGENT_OUTPUT_FILE} in exactly this shape, one entry per day that has any activity:
{"tally":1,"tool":"claude-code","tz":"<my IANA time zone>","days":[{"d":"YYYY-MM-DD","prompts":0,"sessions":0,"in":0,"out":0,"cache":0,"models":{"model-name":0},"projects":{"folder-name":0},"h":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}]}

Then reply with only the file path and the number of days it contains.`,
};
