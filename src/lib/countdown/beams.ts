import type { City } from "../city/city";
import { alpha, lightOf, lotX, mix, type Layout } from "../city/draw";
import type { Show } from "./show";

/**
 * The end of the countdown: every active day is a beam of light from the roof
 * of its building into the clouds, brighter and higher for busier days.
 */

type Ctx = CanvasRenderingContext2D;

export type Beam = {
  day: number;
  /** The building it stands on, and where on its roof, 0 to 1. */
  lot: number;
  across: number;
  /** 1 to 7. */
  level: number;
  /** Its colors, from cyan in January to pink in December. */
  color: string;
  core: string;
};

/** Seconds until the last beam has reached the clouds. */
export const BEAMS_UP = 1.8;

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const easeOut = (p: number) => 1 - Math.pow(1 - clamp(p), 3);

/** Repeatable pseudo-random number from 0 to 1. */
function rnd(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function makeBeams(show: Show, city: City): Beam[] {
  return show.levels.flatMap((level, day) => {
    const lot = city.lots.findIndex((l) => day >= l.from && day < l.to);
    if (!level || lot < 0) return [];
    const { from, to } = city.lots[lot];
    const color = lightOf(day / Math.max(1, show.levels.length - 1));
    const across = (day - from + 0.5) / (to - from);
    return [{ day, lot, across, level, color, core: mix(color, "#ffffff", 0.65) }];
  });
}

type Spot = { x: number; y: number; tx: number; ty: number };

/** Its foot on the roof and its end in the sky. They fan out from the gate. */
function spot(b: Beam, city: City, place: Layout, w: number): Spot {
  const x = w / 2 + lotX(place, b.lot) + b.across * (place.slot - 2);
  const y = place.ground - place.tall * city.lots[b.lot].height;
  const ty = -20 + (1 - b.level / 7) * place.ground * 0.22;
  return { x, y, tx: x + ((x - w / 2) / w) * 0.34 * (y - ty), ty };
}

type Place = { city: City; place: Layout; w: number; h: number };
type Wall = {
  key: string;
  beams: Beam[];
  canvas: HTMLCanvasElement;
  spots: Spot[];
  /** How many of its clouds and beams are drawn. */
  done: number;
};
let wall: Wall | null = null;

const thickness = (b: Beam, slot: number) => Math.max(1, slot / 7) * (0.5 + b.level / 9);
/** How much wider the soft light around a beam is, and how much it widens on its way up. */
const SOFT = 4.5;
const WIDEN = 2.2;
const CLOUDS = 90;

/**
 * All beams at full height, the clouds they light up, and their light in the
 * wet street. Hundreds of beams are slow to draw, so it's done once, and a few
 * at a time during the count (`some`), to have it ready at midnight.
 */
export function prepareBeams(beams: Beam[], at: Place, scale: number, some = Infinity): Wall {
  const { city, place, w, h } = at;
  const key = [w, h, place.ground, scale].map((n) => n.toFixed(2)).join("|");
  const { ground, slot } = place;
  if (wall?.key !== key || wall.beams !== beams) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
    const g = canvas.getContext("2d")!;
    g.scale(scale, scale);
    g.globalCompositeOperation = "lighter";
    wall = { key, beams, canvas, spots: beams.map((b) => spot(b, city, place, w)), done: 0 };
  }
  const { canvas, spots } = wall;
  const g = canvas.getContext("2d")!;
  const until = Math.min(CLOUDS + beams.length, wall.done + some);

  // Low clouds, brighter where beams reach them.
  const u = Math.min(w, h * 0.42);
  for (let i = wall.done; i < Math.min(CLOUDS, until); i++) {
    const x = rnd(i, 31) * w;
    const lit = beams.reduce(
      (sum, b, n) => sum + (Math.abs(spots[n].tx - x) < w * 0.03 ? b.level ** 2 : 0),
      0,
    );
    g.save();
    g.translate(x, rnd(i, 32) ** 1.7 * h * 0.17);
    g.scale(u * (0.1 + 0.16 * rnd(i, 33)), u * (0.03 + 0.04 * rnd(i, 34)));
    const puff = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    const color = lightOf(x / w);
    puff.addColorStop(0, alpha(color, clamp(0.05 + lit / 2000, 0, 0.26)));
    puff.addColorStop(1, alpha(color, 0));
    g.fillStyle = puff;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }

  const long = (h - ground) * 0.75;
  for (let i = Math.max(0, wall.done - CLOUDS); i < until - CLOUDS; i++) {
    const b = beams[i];
    const { x, y, tx, ty } = spots[i];
    const bright = 0.08 + 0.72 * (b.level / 7) ** 2.2;
    // A wide soft one, and a white-hot one inside it.
    for (const [grow, strong] of [
      [SOFT, 0.2],
      [1, 1],
    ]) {
      const light = g.createLinearGradient(x, y, tx, ty);
      light.addColorStop(0, grow > 1 ? b.color : b.core);
      light.addColorStop(0.35, alpha(b.color, 0.6));
      light.addColorStop(1, alpha(b.color, 0.12));
      g.globalAlpha = bright * strong;
      g.fillStyle = light;
      g.beginPath();
      shaft(g, spots[i], (thickness(b, slot) * grow) / 2, 1);
      g.fill();
    }
    const wet = g.createLinearGradient(0, ground, 0, ground + long);
    wet.addColorStop(0, b.color);
    wet.addColorStop(1, alpha(b.color, 0));
    g.globalAlpha = 0.32 * (b.level / 7) ** 2;
    g.fillStyle = wet;
    g.fillRect(x - slot / 9, ground, slot / 4.5, long);
  }
  wall.done = until;
  return wall;
}

/** Adds the outline of a beam to the path. `up` is how far it has come, 0 to 1. */
function shaft(ctx: Ctx, { x, y, tx, ty }: Spot, half: number, up: number) {
  const [ex, ey] = [x + (tx - x) * up, y + (ty - y) * up];
  const end = half * (1 + (WIDEN - 1) * up);
  ctx.moveTo(x - half, y);
  ctx.lineTo(ex - end, ey);
  ctx.lineTo(ex + end, ey);
  ctx.lineTo(x + half, y);
  ctx.closePath();
}

/**
 * Draws all beams `since` seconds after midnight. They go up from the gate
 * outward. Without motion they fade in where they stand. `scale` is that of
 * the whole picture, whatever the context is zoomed to.
 */
export function drawBeams(
  ctx: Ctx,
  beams: Beam[],
  at: Place,
  scale: number,
  since: number,
  calm = false,
) {
  const { w, h, place } = at;
  const { canvas, spots } = prepareBeams(beams, at, scale);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (calm || since >= BEAMS_UP) {
    ctx.globalAlpha = calm ? clamp(since) : 1;
    ctx.drawImage(canvas, 0, 0, w, h);
    ctx.restore();
    return;
  }

  const rising = beams.map((b, i) => {
    const wait = 0.05 + (Math.abs(spots[i].x - w / 2) / w) * 1.7 + 0.2 * rnd(b.day, 8);
    return easeOut((since - wait) / 0.6);
  });
  ctx.save();
  ctx.beginPath();
  beams.forEach((b, i) => {
    if (rising[i] <= 0) return;
    shaft(ctx, spots[i], (thickness(b, place.slot) * SOFT) / 2, rising[i]);
    ctx.rect(spots[i].x - place.slot / 9, place.ground, place.slot / 4.5, h);
  });
  ctx.clip();
  ctx.drawImage(canvas, 0, 0, w, h);
  ctx.restore();
  // The rest of the sky follows once most of them are up.
  const rest = clamp((since - 1.1) / (BEAMS_UP - 1.1));
  if (rest > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "lighten";
    ctx.globalAlpha = rest;
    ctx.drawImage(canvas, 0, 0, w, h);
    ctx.restore();
  }
  // White-hot where they are still climbing.
  ctx.strokeStyle = "#ffffff";
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1.2, place.slot / 12);
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  beams.forEach((_, i) => {
    const up = rising[i];
    if (up <= 0 || up > 0.97) return;
    const { x, y, tx, ty } = spots[i];
    const low = Math.max(0, up - 0.12 * (1.1 - up));
    ctx.moveTo(x + (tx - x) * low, y + (ty - y) * low);
    ctx.lineTo(x + (tx - x) * up, y + (ty - y) * up);
  });
  ctx.stroke();
  ctx.restore();
}
