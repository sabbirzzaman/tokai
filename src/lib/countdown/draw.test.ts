import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleRecords } from "../sample";
import { camera, COUNT, plan, RUN_UP } from "./draw";
import { dronesPerDay, sign } from "./drones";
import { buildShow } from "./show";

const today = new Date(2026, 11, 26);
const year = buildShow(sampleRecords(today), 2026, today)!;
const recent = sampleRecords(today).filter((r) => r.d > "2026-10-10");
const weeks = buildShow(recent, 2026, today)!;

describe("the walk", () => {
  it("only goes forward, and leaves the last gate exactly on zero", () => {
    for (let t = -RUN_UP; t < COUNT; t += 1 / 60) {
      const step = camera(t + 1 / 60) - camera(t);
      // No jumps, even where the run-up becomes the count.
      assert.ok(step >= 0 && step < 0.13, `${t}: ${step}`);
    }
    assert.equal(camera(-RUN_UP - 5), 0);
    assert.ok(Math.abs(camera(COUNT) - plan(year).gates.at(-1)!.z) < 1e-9);
  });

  it("passes one gate in every second", () => {
    const { gates } = plan(year);
    assert.equal(gates.length, 13);
    gates.slice(0, 11).forEach(({ z }, i) => {
      assert.ok(camera(i) < z && camera(i + 1.5) > z, `gate ${i}`);
    });
  });
});

describe("the fireworks", () => {
  it("has one for every active day, in its own second, from its own building", () => {
    for (const show of [year, weeks]) {
      const { bursts, beats, city, lightAt } = plan(show);
      assert.equal(bursts.length, show.levels.filter(Boolean).length);
      beats.forEach((beat, i) => {
        const mine = bursts.filter((b) => b.at >= i && b.at < i + 1);
        assert.equal(mine.length, beat.active);
      });
      for (const b of bursts) {
        const lot = city.lots[b.lot];
        assert.ok(b.seed >= lot.from && b.seed < lot.to);
      }
      assert.ok(lightAt.every((t) => t >= 0 && t < COUNT));
    }
  });
});

describe("the drones", () => {
  it("spell every number without holes, inside its box, for small and large swarms", () => {
    for (const most of [130, 180, 288, 366]) {
      for (const text of ["2027", ...Array.from({ length: 12 }, (_, i) => String(i + 1))]) {
        const { points, gap } = sign(text, most);
        assert.ok(points.length > 20 && points.length <= most, `${text}: ${points.length}`);
        assert.ok(gap < 0.15, `${text} at ${most}: ${gap}`);
        for (const [x, y] of points) {
          assert.ok(Math.abs(x) < 1.7 && y > -0.1 && y < 1.1, `${text}: ${x}, ${y}`);
        }
      }
    }
  });

  it("are enough for people with only a few active days", () => {
    for (const days of [1, 7, 40, 179, 180, 366]) assert.ok(days * dronesPerDay(days) >= 180);
    assert.equal(dronesPerDay(288), 1);
  });
});
