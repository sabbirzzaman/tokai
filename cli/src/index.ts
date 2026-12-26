import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { IMPORT_HASH_KEY, type PayloadV2 } from "../../src/lib/payload";
import { formatUsd } from "../../src/lib/pricing";
import { openUrl } from "./open";
import { readClaudeCode } from "./read";
import { mergeDays, readState, saveDays, savedDays, updateState } from "./saved";
import { summarize } from "./summary";
import { collect, FIX, login, logout, printSync, problem, status, track, untrack } from "./track";

/**
 * `npx tokai-cli`: reads coding-agent logs on this machine, adds them up into
 * daily totals and opens TokAi with them. Nothing is uploaded: the totals
 * travel in the URL fragment (after #), which browsers never send to a server.
 * Only after `tokai login` do daily totals go to the person's own account.
 */

const VERSION = "0.3.0";
// Point it at a local site with --site or TOKAI_URL.
const DEFAULT_SITE = process.env.TOKAI_URL ?? "https://usetokai.vercel.app";
// Windows' `start` can't pass longer URLs; past this we save a file instead.
const MAX_URL = process.platform === "win32" ? 8000 : 1_500_000;

const HELP = `tokai ${VERSION}: count how you use your coding agents. Numbers only.

Usage: npx tokai-cli [command] [options]

Reads Claude Code's local logs and prompt history, adds them up per day and
opens your stats.
Message text, code and file contents never go into the output.

Commands:
  (none)         Count now and open your stats
  track          Count once a day in the background, and keep the totals
  status         Show whether tracking works and what's saved
  untrack        Turn tracking off. Add --delete to delete the saved totals
  login          Connect this computer to your TokAi account, and send it the
                 daily totals once a day
  logout         Disconnect this computer from your account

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

const int = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

async function runCommand(command: string, args: string[]) {
  if (command === "login") return login(VERSION, parseArgs(args).site);
  const everything = command === "untrack" && args[0] === "--delete";
  const extra = args[everything ? 1 : 0];
  if (extra === "-h" || extra === "--help") return void process.stdout.write(HELP);
  if (extra) fail(`${command} doesn't take ${extra}. Run with --help to see options.`);
  if (command === "track") return track(VERSION);
  if (command === "status") return status();
  if (command === "logout") return logout();
  if (command === "untrack") return untrack(everything);
  if (command === "collect") return collect(); // For the scheduler, so not in the help.
  fail(`Unknown command ${command}. Run with --help to see commands.`);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command && !command.startsWith("-")) return runCommand(command, rest);

  const o = parseArgs(process.argv.slice(2));
  const log = (s = "") => (o.json ? process.stderr : process.stdout).write(s + "\n");

  const at = Date.now();
  const cc = await readClaudeCode({ tz: o.tz, configDir: process.env.CLAUDE_CONFIG_DIR });
  // Saved days are split at this computer's midnight, so they don't fit another zone.
  const ownZone = o.tz === Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { tracking, link } = readState();
  const keep = ownZone && (tracking !== undefined || link !== undefined);
  const saved = ownZone ? savedDays("claude-code") : [];
  if (!cc.found && !saved.length) {
    fail(
      "No Claude Code logs found in ~/.claude. If you keep them elsewhere, set CLAUDE_CONFIG_DIR.",
    );
  }
  let days = mergeDays(saved, cc.days);
  if (keep) {
    days = saveDays("claude-code", cc.days);
    updateState({ counted: at });
  }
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
  const { prompts, active, withTokens, tokens, value, unpriced } = summarize(days);

  log();
  log(`  Claude Code, ${days[0].d} to ${days[days.length - 1].d}`);
  log(
    `  ${int.format(active)} active days · ${int.format(prompts)} prompts · ${compact.format(tokens)} tokens`,
  );
  log(`  ${formatUsd(value)} at API list prices`);
  if (withTokens < active) {
    log(`  The dollars cover ${int.format(withTokens)} of those days. Claude Code deletes its`);
    log("  detailed logs after 30 days unless you raise cleanupPeriodDays in its settings.");
    if (!tracking) log("  To keep every day's tokens from now on: npx tokai-cli track");
  }
  if (unpriced.length) log(`  (not priced: ${unpriced.join(", ")})`);
  if (cc.skipped) log(`  Skipped ${int.format(cc.skipped)} unreadable log lines.`);
  const wrong = problem();
  if (wrong) log(`  Daily tracking has a problem. ${wrong} ${FIX}`);
  log();

  const json = JSON.stringify(payload);
  if (o.out) {
    fs.writeFileSync(o.out, json + "\n");
    log(`  Saved to ${o.out}. Drop it on ${o.site}/connect?tool=claude-code`);
    return;
  }

  // Connected: the totals go to the account, and the stats page gets them there.
  if (link && ownZone && o.site === link.site && (await printSync())) {
    const stats = `${o.site}/stats`;
    if (o.open && (await openUrl(stats))) log("  Opened your stats in the browser.");
    else log(`  See your stats: ${stats}`);
    log();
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
