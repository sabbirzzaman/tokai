import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { usageCost } from "../../src/lib/pricing";
import { aggregateClaudeCode, isPrompt, projectName } from "./claude-code";

// Anonymized events shaped like real Claude Code log lines (verified 2026-11-28).
const prompt = (ts: string, content: unknown, extra: Record<string, unknown> = {}) => ({
  type: "user",
  timestamp: ts,
  sessionId: "s1",
  cwd: "/home/someone/code/tokai-web",
  message: { role: "user", content },
  ...extra,
});

const reply = (
  ts: string,
  id: string,
  usage: Record<string, unknown>,
  extra: Record<string, unknown> = {},
) => ({
  type: "assistant",
  timestamp: ts,
  sessionId: "s1",
  requestId: `req_${id}`,
  isSidechain: false,
  message: { id: `msg_${id}`, model: "claude-opus-5-5", usage },
  ...extra,
});

const usage = (input: number, output: number, w5 = 0, w1 = 0, read = 0) => ({
  input_tokens: input,
  output_tokens: output,
  cache_creation_input_tokens: w5 + w1,
  cache_read_input_tokens: read,
  cache_creation: { ephemeral_5m_input_tokens: w5, ephemeral_1h_input_tokens: w1 },
  speed: "standard",
});

const UTC = { timeZone: "UTC" };

describe("isPrompt", () => {
  it("counts typed and pasted text", () => {
    assert.equal(isPrompt(prompt("2026-11-01T10:00:00Z", "fix the bug")), true);
    assert.equal(isPrompt(prompt("2026-11-01T10:00:00Z", '<pasted-content id="a">x')), true);
    assert.equal(
      isPrompt(prompt("2026-11-01T10:00:00Z", [{ type: "text", text: "look at this" }])),
      true,
    );
  });

  it("skips tool output, Claude Code's own messages and subagents", () => {
    const at = "2026-11-01T10:00:00Z";
    assert.equal(isPrompt(prompt(at, [{ type: "tool_result", content: "ok" }])), false);
    assert.equal(isPrompt(prompt(at, "<command-name>/clear</command-name>")), false);
    assert.equal(isPrompt(prompt(at, "<local-command-stdout></local-command-stdout>")), false);
    assert.equal(isPrompt(prompt(at, "<bash-input>ls</bash-input>")), false);
    assert.equal(isPrompt(prompt(at, "<task-notification>done</task-notification>")), false);
    assert.equal(isPrompt(prompt(at, "hello", { isMeta: true })), false);
    assert.equal(isPrompt(prompt(at, "hello", { isSidechain: true })), false);
    assert.equal(isPrompt(prompt(at, "summary", { isCompactSummary: true })), false);
    assert.equal(isPrompt(prompt(at, "   ")), false);
  });
});

describe("projectName", () => {
  it("keeps only the last folder name, as a safe label", () => {
    assert.equal(projectName("/Users/someone/Projects/ai-checker"), "ai-checker");
    assert.equal(projectName("C:\\Users\\someone\\my app"), "my app");
    assert.equal(projectName("/x/what's [this]"), "what-s -this-");
    assert.equal(projectName(""), null);
  });
});

describe("aggregateClaudeCode", () => {
  it("counts each streamed reply once", () => {
    const u = usage(10, 100, 0, 2000, 50_000);
    const days = aggregateClaudeCode(
      [
        prompt("2026-11-01T10:00:00Z", "hi"),
        reply("2026-11-01T10:00:05Z", "a", u),
        reply("2026-11-01T10:00:06Z", "a", u),
        reply("2026-11-01T10:00:07Z", "a", u),
      ],
      UTC,
    );
    assert.equal(days.length, 1);
    const [d] = days;
    assert.equal(d.prompts, 1);
    assert.equal(d.sessions, 1);
    assert.deepEqual(
      { in: d.in, out: d.out, cw: d.cw, cr: d.cr },
      { in: 10, out: 100, cw: 2000, cr: 50_000 },
    );
    assert.deepEqual(d.models["claude-opus-5-5"], {
      n: 1,
      in: 10,
      out: 100,
      cw5: 0,
      cw1: 2000,
      cr: 50_000,
    });
    assert.deepEqual(d.projects, { "tokai-web": 1 });
    assert.equal(d.h[10], 1);
  });

  it("splits days and hours in the given time zone", () => {
    const events = [
      prompt("2026-11-01T20:30:00Z", "late"),
      prompt("2026-11-01T09:00:00Z", "early"),
    ];
    const dhaka = aggregateClaudeCode(events, { timeZone: "Asia/Dhaka" }); // UTC+6
    assert.deepEqual(
      dhaka.map((d) => [d.d, d.prompts]),
      [
        ["2026-11-01", 1],
        ["2026-11-02", 1],
      ],
    );
    assert.equal(dhaka[0].h[15], 1);
    assert.equal(dhaka[1].h[2], 1);
  });

  it("counts subagent tokens but not subagent prompts", () => {
    const days = aggregateClaudeCode(
      [
        prompt("2026-11-01T10:00:00Z", "do the thing", { isSidechain: true }),
        reply("2026-11-01T10:00:05Z", "b", usage(5, 5), { isSidechain: true }),
      ],
      UTC,
    );
    assert.equal(days[0].prompts, 0);
    assert.equal(days[0].out, 5);
  });

  it("marks fast mode, skips synthetic replies, and handles logs without a TTL split", () => {
    const days = aggregateClaudeCode(
      [
        reply("2026-11-01T10:00:00Z", "c", { ...usage(1, 1), speed: "fast" }),
        {
          ...reply("2026-11-01T10:00:00Z", "d", usage(1, 1)),
          message: { id: "msg_d", model: "<synthetic>", usage: usage(1, 1) },
        },
        reply("2026-11-01T10:00:00Z", "e", {
          input_tokens: 0,
          output_tokens: 0,
          cache_creation_input_tokens: 300,
          cache_read_input_tokens: 0,
        }),
      ],
      UTC,
    );
    const m = days[0].models;
    assert.deepEqual(Object.keys(m).sort(), ["claude-opus-5-5", "claude-opus-5-5 fast"]);
    assert.equal(m["claude-opus-5-5"].cw5, 300);
  });

  it("ignores lines it can't place", () => {
    const days = aggregateClaudeCode(
      [null, 42, "text", { type: "user" }, prompt("not a date", "hi"), { type: "summary" }],
      UTC,
    );
    assert.deepEqual(days, []);
  });
});

describe("usageCost", () => {
  it("prices each token kind at list price", () => {
    // Opus 5.5: $4 in, $20 out, $0.20 cache read; writes 1.25x / 2x input.
    const cost = usageCost("claude-opus-5-5", {
      n: 1,
      in: 1_000_000,
      out: 1_000_000,
      cw5: 1_000_000,
      cw1: 1_000_000,
      cr: 1_000_000,
    });
    assert.equal(cost, 4 + 20 + 5 + 8 + 0.2);
  });

  it("doubles fast mode, strips dates, and returns null for unknown models", () => {
    const u = { n: 1, in: 1_000_000, out: 0, cw5: 0, cw1: 0, cr: 0 };
    assert.equal(usageCost("claude-opus-5-5 fast", u), 8);
    assert.equal(usageCost("claude-sonnet-4-5-20250929", u), 3);
    assert.equal(usageCost("gpt-9", u), null);
  });
});
