import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { IMPORT_HASH_KEY, type PayloadV2 } from "../../src/lib/payload";
import { formatUsd, totalTokens, usageCost } from "../../src/lib/pricing";
import { createClaudeCodeAggregator } from "./claude-code";
import { createHistoryAggregator, mergeHistory } from "./history";

/**
 * `npx tokai-cli`: reads coding-agent logs on this machine, adds them up into
 * daily totals and opens TokAi with them. Nothing is uploaded: the totals
 * travel in the URL fragment (after #), which browsers never send to a server.
 */

const VERSION = "0.2.0";
// Point it at a local site with --site or TOKAI_URL.
const DEFAULT_SITE = process.env.TOKAI_URL ?? "https://usetokai.vercel.app";
// Windows' `start` can't pass longer URLs; past this we save a file instead.
const MAX_URL = process.platform === "win32" ? 8000 : 1_500_000;

const HELP = `tokai ${VERSION}: count how you use your coding agents. Numbers only.

Usage: npx tokai-cli [options]

Reads Claude Code's local logs and prompt history, adds them up per day and
opens your stats.
Message text, code and file contents never go into the output.

Options:
  --out <file>   Save the totals as JSON instead of opening the browser
  --json         Print the totals as JSON to stdout
  --no-open      Print the link instead of opening it
  --site <url>   TokAi site to open (default ${DEFAULT_SITE})
  --tz <zone>    Time zone for days and hours (default: this computer's)
  -h, --help     Show this help
`;

type Options = {
  out?: string;
  json: boolean;
  open: boolean;
  site: string;
  tz: string;
};

function parseArgs(argv: string[]): Options {
  const o: Options = {
    json: false,
    open: true,
    site: DEFAULT_SITE,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (!v) fail(`${a} needs a value.`);
      return v;
    };
    if (a === "-h" || a === "--help") {
      process.stdout.write(HELP);
      process.exit(0);
    } else if (a === "-v" || a === "--version") {
      process.stdout.write(VERSION + "\n");
      process.exit(0);
    } else if (a === "--out") o.out = next();
    else if (a === "--json") o.json = true;
    else if (a === "--no-open") o.open = false;
    else if (a === "--site") o.site = next().replace(/\/+$/, "");
    else if (a === "--tz") o.tz = next();
    else fail(`Unknown option ${a}. Run with --help to see options.`);
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: o.tz });
  } catch {
    fail(`"${o.tz}" isn't a time zone. Use a name like Asia/Dhaka.`);
  }
  return o;
}

function fail(message: string): never {
  process.stderr.write(`tokai: ${message}\n`);
  process.exit(1);
}

/** Claude Code keeps logs in ~/.claude, or wherever CLAUDE_CONFIG_DIR points. */
function claudeRoots(): string[] {
  const roots = new Set<string>();
  for (const dir of (process.env.CLAUDE_CONFIG_DIR ?? "").split(",")) {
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

async function readClaudeCode(tz: string) {
  const roots = claudeRoots();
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
  for (const file of files) await read(file, agg.add);
  for (const file of histories) await read(file, past.add);
  return {
    found: files.length + histories.length > 0,
    skipped,
    days: mergeHistory(agg.result(), past.result()),
  };
}

function openUrl(url: string): Promise<boolean> {
  const [cmd, args] =
    process.platform === "darwin"
      ? ["open", [url]]
      : process.platform === "win32"
        ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
        : ["xdg-open", [url]];
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true });
    child.on("error", () => resolve(false));
    child.on("spawn", () => {
      child.unref();
      resolve(true);
    });
  });
}

const int = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

async function main() {
  const o = parseArgs(process.argv.slice(2));
  const log = (s = "") => (o.json ? process.stderr : process.stdout).write(s + "\n");

  const cc = await readClaudeCode(o.tz);
  if (!cc.found) {
    fail(
      "No Claude Code logs found in ~/.claude. If you keep them elsewhere, set CLAUDE_CONFIG_DIR.",
    );
  }
  const days = cc.days;
  if (!days.length) fail("Found Claude Code's folder, but no activity in it yet.");

  const payload: PayloadV2 = {
    tokai: 2,
    tool: "claude-code",
    tz: o.tz,
    via: `cli ${VERSION}`,
    days,
  };

  if (o.json) {
    process.stdout.write(JSON.stringify(payload) + "\n");
    return;
  }

  // Summary in the terminal, so people see the numbers before anything opens.
  const prompts = days.reduce((s, d) => s + d.prompts, 0);
  const active = days.filter((d) => d.prompts > 0).length;
  let tokens = 0;
  let value = 0;
  const unpriced = new Set<string>();
  const withTokens = days.filter((d) => Object.keys(d.models).length > 0 && !d.partial).length;
  for (const d of days) {
    for (const [model, u] of Object.entries(d.models)) {
      tokens += totalTokens(u);
      const c = usageCost(model, u);
      // Leftover tokens from a mostly deleted day aren't a real total.
      if (d.partial) continue;
      if (c === null) unpriced.add(model);
      else value += c;
    }
  }

  log();
  log(`  Claude Code, ${days[0].d} to ${days[days.length - 1].d}`);
  log(
    `  ${int.format(active)} active days · ${int.format(prompts)} prompts · ${compact.format(tokens)} tokens`,
  );
  log(`  ${formatUsd(value)} at API list prices`);
  if (withTokens < active) {
    log(`  The dollars cover ${int.format(withTokens)} of those days. Claude Code deletes its`);
    log("  detailed logs after 30 days unless you raise cleanupPeriodDays in its settings.");
  }
  if (unpriced.size) log(`  (not priced: ${[...unpriced].join(", ")})`);
  if (cc.skipped) log(`  Skipped ${int.format(cc.skipped)} unreadable log lines.`);
  log();

  const json = JSON.stringify(payload);
  if (o.out) {
    fs.writeFileSync(o.out, json + "\n");
    log(`  Saved to ${o.out}. Drop it on ${o.site}/connect?tool=claude-code`);
    return;
  }

  const packed = gzipSync(Buffer.from(json)).toString("base64url");
  const url = `${o.site}/import#${IMPORT_HASH_KEY}=${packed}`;
  if (url.length > MAX_URL) {
    const file = path.resolve("tokai-claude-code.json");
    fs.writeFileSync(file, json + "\n");
    log(`  Too much history for a link, so it's saved to ${file}.`);
    log(`  Drop that file on ${o.site}/connect?tool=claude-code`);
    return;
  }

  if (o.open && (await openUrl(url))) {
    log("  Opened your stats in the browser. Only these totals were sent to it.");
  } else {
    log("  Open this link to see your stats (the data is in the link, not on a server):");
    log();
    log(url);
  }
  log();
}

// Piped into `head` or similar: stop quietly once the reader goes away.
for (const stream of [process.stdout, process.stderr]) {
  stream.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EPIPE") process.exit(0);
    throw err;
  });
}

main().catch((err: unknown) => fail(err instanceof Error ? err.message : String(err)));
