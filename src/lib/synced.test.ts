import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { recordsFrom } from "./synced";
import { apiValue } from "./value";

const usage = (out: number) => ({ n: 1, in: 0, out, cw5: 0, cw1: 0, cr: 0 });
const day = (prompts: number, out: number, over = {}) => ({
  tool: "claude-code",
  day: {
    d: "2026-12-01",
    prompts,
    sessions: 1,
    in: 0,
    out,
    cw: 0,
    cr: 0,
    models: out ? { "claude-opus-5-6": usage(out) } : {},
    projects: { app: prompts },
    h: [prompts, ...Array(23).fill(0)],
    ...over,
  },
});

describe("recordsFrom", () => {
  it("adds two computers together", () => {
    const [r, ...more] = recordsFrom([day(4, 200), day(10, 500)]);
    assert.equal(more.length, 0);
    assert.deepEqual([r.prompts, r.sessions, r.tokens.output], [14, 2, 700]);
    assert.deepEqual([r.projects, r.hours?.[0]], [{ app: 14 }, 14]);
    assert.deepEqual(
      [r.models, r.usage],
      [{ "claude-opus-5-6": 2 }, { "claude-opus-5-6": { ...usage(700), n: 2 } }],
    );
  });

  it("prices only the computer with full logs", () => {
    const full = apiValue(recordsFrom([day(4, 200)])).dollars;
    for (const other of [day(10, 500, { partial: true }), day(10, 0)]) {
      for (const pair of [
        [day(4, 200), other],
        [other, day(4, 200)],
      ]) {
        const [r] = recordsFrom(pair);
        assert.equal(r.prompts, 14);
        assert.equal(r.partial, undefined);
        assert.equal(apiValue([r]).dollars, full);
      }
    }
  });

  it("keeps a day marked as leftovers when no computer has full logs", () => {
    const [r] = recordsFrom([day(4, 200, { partial: true }), day(10, 0)]);
    assert.equal(r.partial, true);
  });

  it("keeps different days and tools apart, and leaves out what isn't a day", () => {
    const records = recordsFrom([
      day(1, 1),
      day(1, 1, { d: "2026-12-02" }),
      { ...day(1, 1), tool: "codex" },
      { ...day(1, 1), tool: "unknown" },
      day(1, 1, { note: "text" }),
      { tool: "claude-code", day: null },
    ]);
    assert.equal(records.length, 3);
  });
});
