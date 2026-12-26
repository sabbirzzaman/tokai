import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { strToU8, zipSync } from "fflate";
import { aggregateChat, estimateTokens, type ChatMessage } from "./aggregate";
import { extractTextEntry } from "./unzip";

const at = (iso: string) => Date.parse(iso);
const msg = (m: Partial<ChatMessage> & Pick<ChatMessage, "role" | "ts">): ChatMessage => ({
  conversation: "c1",
  title: "Trip plan",
  chars: 40,
  ...m,
});

describe("aggregateChat", () => {
  it("counts prompts, conversations and estimated tokens per local day", () => {
    const days = aggregateChat(
      [
        msg({ role: "user", ts: at("2026-11-01T09:00:00Z"), chars: 41 }),
        msg({ role: "assistant", ts: at("2026-11-01T09:00:10Z"), chars: 400, model: "m-1" }),
        msg({ role: "user", ts: at("2026-11-01T10:00:00Z"), conversation: "c2", title: "" }),
        msg({ role: "assistant", ts: at("2026-11-01T10:00:10Z"), conversation: "c2" }),
      ],
      { tool: "chatgpt", timeZone: "UTC" },
    );
    assert.equal(days.length, 1);
    const [d] = days;
    assert.equal(d.prompts, 2);
    assert.equal(d.sessions, 2);
    assert.equal(d.exact, false);
    assert.deepEqual(d.tokens, { input: 11 + 10, output: 100 + 10, cache: 0 });
    assert.deepEqual(d.models, { "m-1": 1 });
    assert.deepEqual(d.projects, { "Trip plan": 1, "Untitled chat": 1 });
    assert.equal(d.hours?.[9], 1);
    assert.equal(d.hours?.[10], 1);
  });

  it("uses the given time zone for days and hours", () => {
    const days = aggregateChat([msg({ role: "user", ts: at("2026-11-01T20:00:00Z") })], {
      tool: "claude",
      timeZone: "Asia/Dhaka",
    });
    assert.equal(days[0].d, "2026-11-02");
    assert.equal(days[0].hours?.[2], 1);
  });

  it("skips messages without a usable time", () => {
    assert.deepEqual(
      aggregateChat([msg({ role: "user", ts: NaN })], { tool: "claude", timeZone: "UTC" }),
      [],
    );
  });

  it("estimates four characters per token, rounding up", () => {
    assert.equal(estimateTokens(0), 0);
    assert.equal(estimateTokens(1), 1);
    assert.equal(estimateTokens(8), 2);
  });
});

async function* chunked(bytes: Uint8Array, size = 7) {
  for (let i = 0; i < bytes.length; i += size) yield bytes.subarray(i, i + size);
}

describe("extractTextEntry", () => {
  const zip = zipSync({
    "photos/a.png": [new Uint8Array(5000), { level: 0 }],
    "conversations.json": [strToU8('[{"t":"héllo ✓"}]'), { level: 9 }],
    "other.json": strToU8("{}"),
  });

  it("returns only the matching entry, decoded as UTF-8", async () => {
    const text = await extractTextEntry(chunked(zip), (p) => p.endsWith("conversations.json"));
    assert.equal(text, '[{"t":"héllo ✓"}]');
  });

  it("reads stored (uncompressed) entries", async () => {
    const stored = zipSync({ "x/conversations.json": [strToU8("[]"), { level: 0 }] });
    assert.equal(await extractTextEntry(chunked(stored), (p) => p.endsWith(".json")), "[]");
  });

  it("returns null when nothing matches, and reports progress", async () => {
    let seen = 0;
    const text = await extractTextEntry(
      chunked(zip, 1000),
      (p) => p === "missing.json",
      (n) => (seen = n),
    );
    assert.equal(text, null);
    assert.equal(seen, zip.length);
  });

  it("fails clearly on a cut-off file", async () => {
    const big = zipSync({ "conversations.json": strToU8("x".repeat(100_000)) }, { level: 0 });
    await assert.rejects(
      extractTextEntry(chunked(big.subarray(0, 50_000), 4096), (p) => p.endsWith(".json")),
    );
  });
});
