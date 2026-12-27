import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { visitUrl } from "./visit-url";

describe("visitUrl", () => {
  it("cuts off the stats in import and shared links", () => {
    assert.equal(visitUrl("https://site.test/import#d=H4sIAAAA"), "https://site.test/import");
    assert.equal(visitUrl("https://site.test/2026#y=2026&l=AbC&n=5"), "https://site.test/2026");
  });

  it("cuts off everything after a question mark", () => {
    assert.equal(
      visitUrl("https://site.test/auth/callback?code=secret#x=1"),
      "https://site.test/auth/callback",
    );
  });

  it("leaves a plain page as it is", () => {
    assert.equal(visitUrl("https://site.test/"), "https://site.test/");
  });
});
