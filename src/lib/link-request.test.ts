import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { linkCode, parseLinkRequest } from "./link-request";

const k = "3f9ac21b" + "0".repeat(56);
const m = "b".repeat(64);
const fragment = (n: string) => new URLSearchParams({ k, m, n }).toString();

describe("parseLinkRequest", () => {
  it("reads what the CLI sends", () => {
    const request = parseLinkRequest(fragment("My Mac & co"));
    assert.deepEqual(request, { hash: k, machine: m, name: "My Mac & co" });
    assert.equal(linkCode(request!), "3F9A-C21B");
  });

  it("cleans the name up", () => {
    assert.equal(parseLinkRequest(fragment("a\nb".padEnd(99, "c")))?.name.length, 64);
    assert.equal(parseLinkRequest(fragment(" "))?.name, "My computer");
  });

  it("rejects anything else", () => {
    for (const bad of ["", "k=1&m=2", `k=${k}`, `k=${k}&m=${m.toUpperCase()}`]) {
      assert.equal(parseLinkRequest(bad), null, bad);
    }
  });
});
