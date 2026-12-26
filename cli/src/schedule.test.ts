import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { crontabWith, launchdPlist, systemdService, windowsTask } from "./schedule";

const job = { node: "/opt/R&D/100% node/bin/node", script: "/home/o'neil/.tokai/tokai.mjs" };

describe("scheduler files", () => {
  it("escapes paths for launchd and Task Scheduler", () => {
    for (const text of [launchdPlist(job), windowsTask(job)]) {
      assert.ok(text.includes("/opt/R&#38;D/100% node/bin/node"));
      assert.ok(text.includes("o&#39;neil"));
    }
  });

  it("quotes paths for systemd", () => {
    assert.match(
      systemdService({ node: "/a b/$x/50%/node", script: "/s.mjs" }),
      /^ExecStart="\/a b\/\$\$x\/50%%\/node" "\/s\.mjs" collect$/m,
    );
  });

  it("adds one line to a crontab, replaces it, and removes only that line", () => {
    const own = "MAILTO=me\n5 4 * * * backup\n";
    const once = crontabWith(own, job);
    assert.equal(crontabWith(once, job), once);
    assert.equal(once.split("\n").length, own.split("\n").length + 1);
    assert.ok(once.includes("100\\% node"));
    assert.ok(once.includes("o'\\''neil"));
    assert.equal(crontabWith(once, null), own);
    assert.equal(crontabWith(crontabWith("", job), null), "");
  });
});
