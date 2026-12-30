import { addDays, dayKey, weekdayIndex } from "./dates";
import type { ModelUsage } from "./pricing";
import type { ToolId } from "./tools";
import type { DayRecord } from "./types";

/**
 * A made-up year, so people can explore the dashboard before connecting
 * anything. Every day has its own seed, so a date always looks the same. It
 * covers all of 2026, and carries on to today after that. Labelled "Sample
 * data" in the UI, except in a `#demo-clean` recording (demo.ts).
 */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Profile = {
  tool: ToolId;
  exact: boolean;
  weekdayChance: number;
  weekendChance: number;
  prompts: [number, number];
  promptsPerSession: number;
  tokensPerPrompt: { input: number; output: number; cache: number };
  models: [string, number][];
  projects: string[];
  /** Relative weight for each hour of the day. */
  hourWeights: number[];
};

const curve = (peaks: [number, number, number][]) =>
  Array.from({ length: 24 }, (_, h) =>
    peaks.reduce((sum, [at, width, height]) => {
      const dist = Math.min(Math.abs(h - at), 24 - Math.abs(h - at));
      return sum + height * Math.exp(-(dist * dist) / (2 * width * width));
    }, 0.02),
  );

const PROFILES: Profile[] = [
  {
    tool: "claude-code",
    exact: true,
    weekdayChance: 0.9,
    weekendChance: 0.28,
    prompts: [14, 96],
    promptsPerSession: 7,
    // Agent loops re-read the context on every step, so cache reads dominate.
    tokensPerPrompt: { input: 900, output: 6000, cache: 1_050_000 },
    models: [
      ["claude-opus-5-5", 0.62],
      ["claude-sonnet-5-5", 0.33],
      ["claude-haiku-5-5", 0.05],
    ],
    projects: ["tokai-web", "portfolio-v3", "rust-raytracer", "dotfiles", "hackathon-bot"],
    hourWeights: curve([
      [15, 2, 0.7],
      [23, 1.8, 1],
    ]),
  },
  {
    tool: "chatgpt",
    exact: false,
    weekdayChance: 0.55,
    weekendChance: 0.25,
    prompts: [4, 34],
    promptsPerSession: 4,
    tokensPerPrompt: { input: 140, output: 520, cache: 0 },
    models: [
      ["gpt-5", 0.7],
      ["gpt-5-mini", 0.3],
    ],
    projects: [
      "Lisbon trip on a budget",
      "Cover letter rewrite",
      "Explain eigenvectors simply",
      "4-day gym split",
      "Fresh pasta from scratch",
      "Birthday gift ideas",
    ],
    hourWeights: curve([
      [10, 2, 0.8],
      [20, 2, 0.9],
    ]),
  },
  {
    tool: "claude",
    exact: false,
    weekdayChance: 0.34,
    weekendChance: 0.15,
    prompts: [3, 22],
    promptsPerSession: 5,
    tokensPerPrompt: { input: 260, output: 780, cache: 0 },
    models: [["claude-opus-5-5", 1]],
    projects: ["Thesis chapter 2 feedback", "Essay outline", "Interview prep", "Notes on Dune"],
    hourWeights: curve([
      [13, 2.5, 0.6],
      [22, 2, 0.7],
    ]),
  },
];

function spread(total: number, weights: number[], rand: () => number) {
  const jittered = weights.map((w) => w * (0.6 + rand() * 0.8));
  const sum = jittered.reduce((a, b) => a + b, 0);
  const out = jittered.map((w) => Math.floor((w / sum) * total));
  let rest = total - out.reduce((a, b) => a + b, 0);
  while (rest > 0) {
    out[Math.floor(rand() * 24)]++;
    rest--;
  }
  return out;
}

function pickWeighted(rand: () => number, entries: [string, number][]) {
  let r = rand();
  for (const [name, w] of entries) {
    if ((r -= w) <= 0) return name;
  }
  return entries[0][0];
}

/** Sample mode assumes a made-up $200 plan so the value card has something to compare. */
export const SAMPLE_PLAN = 200;

const FIRST_DAY = new Date(2026, 0, 1);
const LAST_DAY = new Date(2026, 11, 31);

/** How busy each month is: a slow start, a push in spring, a big finish. */
const MONTHS = [0.55, 0.6, 0.72, 0.92, 0.95, 0.72, 0.62, 0.66, 0.78, 0.85, 1.15, 1.3];

/** Spans of MM-DD, first and last day included. */
type Span = [string, string];
const within = (spans: Span[], day: string) => spans.some(([a, b]) => day >= a && day <= b);
/** Time off: hardly any AI. */
const QUIET: Span[] = [
  ["02-16", "02-22"],
  ["06-29", "07-12"],
  ["09-07", "09-13"],
  ["12-24", "12-26"],
];
/** Coding every day: six weeks in spring, and both ends of the year. */
const DAILY: Span[] = [
  ["01-01", "01-01"],
  ["04-06", "05-17"],
  ["12-27", "12-31"],
];

let cached: { key: string; records: DayRecord[] } | null = null;

export function sampleRecords(today = new Date()): DayRecord[] {
  const last = today > LAST_DAY ? today : LAST_DAY;
  const key = dayKey(last);
  if (cached?.key === key) return cached.records;

  const records: DayRecord[] = [];
  for (let i = 0, date = FIRST_DAY; dayKey(date) <= key; date = addDays(FIRST_DAY, ++i)) {
    const rand = mulberry32(Math.imul(i + 1, 0x9e3779b1));
    const weekend = weekdayIndex(date) >= 5;
    const day = dayKey(date).slice(5);
    const quiet = within(QUIET, day);
    const daily = within(DAILY, day);
    const pace = MONTHS[date.getMonth()] * (weekend ? 0.5 : 1) * (quiet ? 0.4 : 1);

    for (const p of PROFILES) {
      const chance = (weekend ? p.weekendChance : p.weekdayChance) * (quiet ? 0.15 : 1);
      if (rand() > chance && !(daily && p.tool === "claude-code")) continue;

      const [lo, hi] = p.prompts;
      const prompts = Math.max(1, Math.round((lo + rand() * (hi - lo)) * pace));
      const sessions = Math.max(
        1,
        Math.round(prompts / (p.promptsPerSession * (0.6 + rand() * 0.8))),
      );

      const models: Record<string, number> = {};
      const replies = Math.round(prompts * 1.6);
      for (let i = 0; i < Math.min(replies, 12); i++) {
        const m = pickWeighted(rand, p.models);
        models[m] = (models[m] ?? 0) + Math.ceil(replies / 12);
      }

      const projects: Record<string, number> = {};
      const picks = 1 + Math.floor(rand() * 2);
      let left = prompts;
      for (let i = 0; i < picks && left > 0; i++) {
        // Skew towards the first projects so there's a clear "top" list.
        const name = p.projects[Math.floor(Math.pow(rand(), 1.8) * p.projects.length)];
        const n = i === picks - 1 ? left : Math.ceil(left * (0.5 + rand() * 0.4));
        projects[name] = (projects[name] ?? 0) + n;
        left -= n;
      }

      const v = () => 0.7 + rand() * 0.6;
      const tokens = {
        input: Math.round(prompts * p.tokensPerPrompt.input * v()),
        output: Math.round(prompts * p.tokensPerPrompt.output * v()),
        cache: Math.round(prompts * p.tokensPerPrompt.cache * v()),
      };

      // Exact sources get per-model usage, like a CLI import, so the sample
      // shows API value too. About 4% of cache traffic is writes, mostly 1-hour.
      let usage: Record<string, ModelUsage> | undefined;
      if (p.exact) {
        usage = {};
        const replyTotal = Object.values(models).reduce((a, b) => a + b, 0);
        for (const [m, n] of Object.entries(models)) {
          const share = n / replyTotal;
          const writes = tokens.cache * 0.04 * share;
          usage[m] = {
            n,
            in: Math.round(tokens.input * share),
            out: Math.round(tokens.output * share),
            cw5: Math.round(writes * 0.08),
            cw1: Math.round(writes * 0.92),
            cr: Math.round(tokens.cache * 0.96 * share),
          };
        }
      }

      records.push({
        tool: p.tool,
        d: dayKey(date),
        prompts,
        sessions,
        tokens,
        exact: p.exact,
        models,
        projects,
        hours: spread(prompts, p.hourWeights, rand),
        usage,
      });
    }
  }

  cached = { key, records };
  return records;
}
