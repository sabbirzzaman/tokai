import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { localDayHour } from "../../src/lib/local-time";
import type { DayV2 } from "../../src/lib/payload";
import { createClaudeCodeAggregator } from "./claude-code";
import { createHistoryAggregator, mergeHistory } from "./history";

/** Claude Code keeps logs in ~/.claude, or wherever CLAUDE_CONFIG_DIR points. */
function claudeRoots(configDir: string): string[] {
  const roots = new Set<string>();
  for (const dir of configDir.split(",")) {
    if (dir.trim()) roots.add(path.resolve(dir.trim()));
  }
  roots.add(path.join(os.homedir(), ".claude"));
  roots.add(path.join(os.homedir(), ".config", "claude"));
  return [...roots].filter((r) => fs.existsSync(r));
}

function listJsonl(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) listJsonl(p, out);
    else if (entry.isFile() && entry.name.endsWith(".jsonl")) out.push(p);
  }
  return out;
}

/**
 * Yields a file's lines, split on "\n" only. (node:readline also splits on
 * U+2028 and U+2029, which JSON allows raw inside strings, so it would cut
 * some log lines in half.)
 */
async function* lines(file: string): AsyncGenerator<string> {
  let rest = "";
  for await (const chunk of fs.createReadStream(file, { encoding: "utf8" })) {
    const parts = (rest + chunk).split("\n");
    rest = parts.pop() ?? "";
    yield* parts;
  }
  if (rest) yield rest;
}

const DAY = 24 * 60 * 60 * 1000;

function changedAfter(file: string, time: number): boolean {
  try {
    return fs.statSync(file).mtimeMs >= time;
  } catch {
    return false; // Deleted since it was listed.
  }
}

export type ReadResult = { found: boolean; skipped: number; days: DayV2[] };

/**
 * Reads Claude Code's logs and prompt history into daily totals.
 *
 * With `since` (the time of the last count, in milliseconds) it returns only
 * the days from the day before that on. Everything that happened on a day is
 * in files changed on that day or later, so older files don't need reading,
 * and the days it does return are complete.
 */
export async function readClaudeCode(options: {
  tz: string;
  since?: number;
  configDir?: string;
}): Promise<ReadResult> {
  const { tz, since, configDir = "" } = options;
  const roots = claudeRoots(configDir);
  const under = (name: string) =>
    roots.map((r) => path.join(r, name)).filter((p) => fs.existsSync(p));
  const files = under("projects").flatMap((d) => listJsonl(d));
  const histories = under("history.jsonl");
  const agg = createClaudeCodeAggregator({ timeZone: tz });
  const past = createHistoryAggregator({ timeZone: tz });
  let skipped = 0;
  const read = async (file: string, add: (event: unknown) => void) => {
    for await (const line of lines(file)) {
      if (!line.trim()) continue;
      let event: unknown;
      try {
        event = JSON.parse(line);
      } catch {
        skipped++;
        continue;
      }
      add(event);
    }
  };

  // The first day starts at most a day before `since - DAY`; the third is slack.
  const needed =
    since === undefined ? files : files.filter((f) => changedAfter(f, since - 3 * DAY));
  for (const file of needed) await read(file, agg.add);
  for (const file of histories) await read(file, past.add);

  const first = since === undefined ? "" : (localDayHour(tz)(since - DAY)?.d ?? "");
  const recent = (days: DayV2[]) => days.filter((x) => x.d >= first);
  return {
    found: files.length + histories.length > 0,
    skipped,
    days: mergeHistory(recent(agg.result()), recent(past.result())),
  };
}
