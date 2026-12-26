import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { formatUsd } from "../../src/lib/pricing";
import { readClaudeCode } from "./read";
import {
  clearSaved,
  home,
  readState,
  saveDays,
  savedDays,
  scriptPath,
  updateState,
  writeSafely,
} from "./saved";
import { scheduler } from "./schedule";
import { summarize } from "./summary";

/**
 * Daily counting in the background. Everything stays in ~/.tokai on this
 * computer: a copy of this program for the scheduler to run, and daily totals.
 */

const TOOL = "claude-code";
const DAY = 24 * 60 * 60 * 1000;
const int = new Intl.NumberFormat("en-US");
const log = (s = "") => process.stdout.write(s + "\n");
const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const message = (err: unknown) => (err instanceof Error ? err.message : String(err));
const when = (ms: number) =>
  new Date(ms).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

/** What the scheduler runs. Counts recent days and saves them, silently. */
export async function collect() {
  const { counted, tracking } = readState();
  if (!tracking) return;
  const at = Date.now();
  try {
    const { days } = await readClaudeCode({
      tz: localZone(),
      since: counted,
      configDir: tracking.configDir,
    });
    saveDays(TOOL, days);
    updateState({ counted: at, background: { at } });
  } catch (err) {
    updateState({ background: { at, error: message(err) } });
    process.exitCode = 1;
  }
}

/** Waits for the scheduler's first run, to know that it really works. */
async function firstRun(after: number): Promise<{ at: number; error?: string } | null> {
  for (let i = 0; i < 60; i++) {
    const { background } = readState();
    if (background && background.at >= after) return background;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return null;
}

export async function track(version: string) {
  const self = fileURLToPath(import.meta.url);
  if (!self.endsWith(".mjs")) {
    throw new Error(
      "Tracking needs the built program: npm run build:cli, then cli/dist/tokai.mjs.",
    );
  }
  const configDir = process.env.CLAUDE_CONFIG_DIR;
  const at = Date.now();
  const { found, days } = await readClaudeCode({ tz: localZone(), configDir });
  if (!found) {
    throw new Error(
      "No Claude Code logs found in ~/.claude. If you keep them elsewhere, set CLAUDE_CONFIG_DIR.",
    );
  }
  const all = saveDays(TOOL, days);
  if (self !== scriptPath()) writeSafely(scriptPath(), fs.readFileSync(self));
  const since = readState().tracking?.since ?? at;
  updateState({
    counted: at,
    background: undefined,
    tracking: { since, version, node: process.execPath, ...(configDir ? { configDir } : {}) },
  });

  const daily = scheduler();
  const installedAt = Date.now();
  try {
    await daily.install({ node: process.execPath, script: scriptPath() });
  } catch (err) {
    clearSaved(false);
    throw new Error(`Saved today's count, but couldn't set up the daily one: ${message(err)}`);
  }

  log();
  log("  Tracking is on. Your usage is counted once a day, in the background.");
  if (daily.start()) {
    const first = await firstRun(installedAt);
    if (first && !first.error) log("  Tested: the first background count worked.");
    else if (first) log(`  But the first background count failed: ${first.error}`);
    else log("  The first background count hasn't finished yet. Check: npx tokai-cli status");
  }
  log();
  printSaved(all);
  log("  Nothing is uploaded. It's all in ~/.tokai, daily totals only.");
  log();
  log("  See your stats:  npx tokai-cli");
  log("  Check on it:     npx tokai-cli status");
  log("  Turn it off:     npx tokai-cli untrack");
  log();
}

function printSaved(days: ReturnType<typeof savedDays>) {
  if (!days.length) {
    log("  Nothing saved yet.");
    return;
  }
  const s = summarize(days);
  log(`  Saved: ${int.format(s.active)} active day${s.active === 1 ? "" : "s"} since ${days[0].d}`);
  log(
    `  ${int.format(s.withTokens)} of them with tokens, ${formatUsd(s.value)} at API list prices`,
  );
}

/** Why the background count isn't working, or null when it's fine. */
export function problem(): string | null {
  const { tracking, background } = readState();
  if (!tracking) return null;
  if (!scheduler().installed()) return "The daily count is no longer set up on this computer.";
  if (!fs.existsSync(tracking.node)) return "The Node.js it was set up with is gone.";
  if (!fs.existsSync(scriptPath())) return "Its program in ~/.tokai is gone.";
  if (background?.error) return `The last background count failed: ${background.error}`;
  if (Date.now() - Math.max(background?.at ?? 0, tracking.since) > 3 * DAY) {
    return "It hasn't run for more than 3 days.";
  }
  return null;
}

export const FIX = "To fix it, run: npx tokai-cli track";

export function status() {
  const { tracking, counted, background } = readState();
  const days = savedDays(TOOL);
  log();
  if (!tracking) {
    log("  Tracking is off. To count your usage every day: npx tokai-cli track");
  } else {
    const wrong = problem();
    if (wrong) {
      log(`  Tracking has a problem. ${wrong}`);
      log(`  ${FIX}`);
    } else {
      log("  Tracking is on, once a day.");
    }
    if (counted) log(`  Last counted: ${when(counted)}`);
    if (background) log(`  Last background run: ${when(background.at)}`);
    log(`  Version ${tracking.version}, on since ${when(tracking.since)}`);
  }
  if (tracking || days.length) {
    log();
    printSaved(days);
    log(`  In ${home()}`);
  }
  log();
}

export function untrack(everything: boolean) {
  scheduler().remove();
  const kept = !everything && savedDays(TOOL).length;
  clearSaved(everything);
  log();
  log("  Tracking is off.");
  if (kept) {
    log(`  Your saved totals are still in ${home()}, because Claude Code may have deleted`);
    log("  the logs they came from. To delete them too: npx tokai-cli untrack --delete");
  } else if (everything) {
    log("  Deleted everything TokAi saved on this computer.");
  }
  log();
}
