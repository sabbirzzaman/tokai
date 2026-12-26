import { SITE } from "../brand";
import { drawLogo } from "../canvas-art";
import { buildCity } from "../city/city";
import {
  APPROACH,
  drawCity,
  drawWeather,
  layout,
  LEAD,
  LENGTH,
  lotX,
  MARCH_HORIZON,
  RISE,
  type Scene,
} from "../city/draw";
import { formatInt } from "../format";
import { drawDrones } from "./drones";
import { beats, type Beat, type Show } from "./show";

/**
 * Draws one frame of the countdown. The player, the still image and the video
 * all go through here, so they always match. Same inputs, same picture.
 *
 * Before 0 you stand at the gate of a dark city. From 0 to 12 s you walk
 * through it, one gate a second, under a swarm of drones that flies the count.
 * The buildings of that month (or week) light up, so do the drones of its
 * active days, and its busiest day gets a firework. At 12 s you come out, the
 * swarm opens into the new year, and every active day goes off as a firework
 * over the lit skyline. The picture settles by END.
 *
 * Sizes are CSS pixels: scale the context first for dense screens.
 */

export const COUNT = 12;
export const END = 16;
/** Seconds before the count when the walk to the gate begins. */
export const RUN_UP = APPROACH;

const INK = "#eef0fb";
const SOFT = "#c3c7e2";
const SUN = "#ffc83d";
const NIGHT = "#07070f";
const COLORS = ["#35dcff", "#ff4a9b", "#ffc83d", "#9a8cff", "#ffffff", "#ff8a4c"];

export type Fonts = { text: string };

export type Frame = {
  w: number;
  h: number;
  /** Seconds since the count began. END or more is the poster. */
  t: number;
  show: Show;
  fonts: Fonts;
  /** Space at the top to keep clear, and at the bottom for buttons. */
  top?: number;
  inset?: number;
  /** Adds the logo and address, for images that leave the site. */
  brand?: boolean;
  sample?: boolean;
  /** Words for a picture that isn't about one person, such as `src/app/2026/opengraph-image.jpg`. */
  poster?: { title: string; line: string };
  /** Stays outside the gate: nothing moves, the city just lights up. */
  calm?: boolean;
  /** Leaves out the rain and traffic, for a picture that `drawRest` goes over. */
  dry?: boolean;
};

type Ctx = CanvasRenderingContext2D;

type Burst = {
  /** When its day is counted, and when it goes off over the skyline. */
  at: number;
  again: number;
  /** The busiest day of its second, which also goes off during the walk. */
  best: boolean;
  /** Where in the sky, 0 to 1. */
  x: number;
  y: number;
  level: number;
  /** The building it's launched from. */
  lot: number;
  color: string;
  color2: string;
  seed: number;
};

/** Repeatable pseudo-random number from 0 to 1. */
function rnd(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const easeOut = (p: number) => 1 - Math.pow(1 - clamp(p), 3);

/** Avenue covered in a second, which is also the distance between two gates. */
const PACE = LENGTH / COUNT;

/** How far down the avenue the camera is at a moment of the count. */
export function camera(t: number): number {
  if (t <= 0) return Math.max(0, 1 + t / RUN_UP) ** 2.2;
  // Speeds up in the last second, to leave the last gate exactly on zero.
  return 1 + PACE * Math.min(t, COUNT) + LEAD * clamp(t - (COUNT - 1)) ** 2;
}

function makePlan(show: Show) {
  const city = buildCity(show);
  const list = beats(show);

  // The buildings of a second come on one after the other, just before their fireworks.
  const lightAt = city.lots.map(() => 0);
  for (let b = 0; b < COUNT; b++) {
    const mine = city.lots.flatMap((lot, i) => (lot.beat === b ? [i] : []));
    mine.forEach((i, k) => (lightAt[i] = b + (0.65 * k) / mine.length));
  }

  const bursts: Burst[] = [];
  list.forEach((beat, i) => {
    let k = 0;
    const most = Math.max(...show.levels.slice(beat.from, beat.to));
    const best = most > 0 ? show.levels.indexOf(most, beat.from) : -1;
    for (let day = beat.from; day < beat.to; day++) {
      const level = show.levels[day];
      if (!level) continue;
      const c = Math.floor(rnd(day, 1) * COLORS.length);
      bursts.push({
        at: i + 0.3 + (0.6 * k) / Math.max(1, beat.active - 1),
        again: COUNT + 0.75 + rnd(day, 3) * 2.2,
        best: day === best,
        // Fixed steps that never bunch up, so neighbouring days land apart.
        x: (0.5 + bursts.length * 0.754878 + rnd(day, 2) * 0.16) % 1,
        y: (0.5 + bursts.length * 0.56984 + rnd(day, 4) * 0.16) % 1,
        level,
        lot: city.lots.findIndex((lot) => day >= lot.from && day < lot.to),
        color: COLORS[c],
        color2: COLORS[(c + 1 + Math.floor(rnd(day, 5) * 4)) % COLORS.length],
        seed: day,
      });
      k++;
    }
  });

  const name = (b: Beat) =>
    show.mode === "months" ? b.caption.slice(0, 3) : b.caption.replace("Week of ", "");
  const gates = [
    ...list.map((b, i) => ({ z: 1 + LEAD + PACE * i, label: name(b) })),
    { z: 1 + LEAD + LENGTH, label: String(show.year + 1) },
  ];
  return { city, beats: list, bursts, lightAt, gates };
}

const cache = new WeakMap<Show, ReturnType<typeof makePlan>>();

export function plan(show: Show) {
  const made = cache.get(show) ?? makePlan(show);
  cache.set(show, made);
  return made;
}

/** A firework: streaks of light with bright tips. `age` null draws it fully open and still. */
function drawBurst(
  ctx: Ctx,
  b: Burst,
  x: number,
  y: number,
  r: number,
  age: number | null,
  strength = 1,
) {
  const rays = 8 + b.level * 2;
  const open = age === null ? 1 : easeOut(age / 0.5);
  const fade = strength * (age === null ? 0.9 : clamp(1 - (age / 1.5) ** 2));
  if (fade <= 0 || r < 1) return;
  const fall = age === null ? 0 : r * 0.2 * age * age;
  const from = age === null ? 0.42 : 0.1 + 0.72 * easeOut(age / 1.2);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  // Its light on the air around it, strongest as it goes off.
  const light = fade * (age === null ? 0.1 : 0.1 + 0.4 * clamp(1 - age / 0.35));
  const air = ctx.createRadialGradient(x, y, 0, x, y, r * 1.5);
  air.addColorStop(0, b.color);
  air.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = light;
  ctx.fillStyle = air;
  ctx.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);

  ctx.globalAlpha = fade;
  ctx.lineCap = "round";
  const dot = Math.max(0.5, r * 0.018);
  ctx.lineWidth = Math.max(0.7, r * 0.024);
  for (const second of [false, true]) {
    ctx.strokeStyle = second ? b.color2 : b.color;
    ctx.beginPath();
    for (let i = 0; i < rays; i++) {
      if ((i % 3 === 0) !== second) continue;
      const a = ((i + rnd(b.seed + i, 6) * 0.5) / rays) * Math.PI * 2;
      const len = r * open * (0.76 + rnd(b.seed + i, 7) * 0.32);
      const inner = Math.min(from, 0.94) * len;
      ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner + fall * 0.7);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len + fall);
    }
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  for (let i = 0; i < rays; i++) {
    const a = ((i + rnd(b.seed + i, 6) * 0.5) / rays) * Math.PI * 2;
    const len = r * open * (0.76 + rnd(b.seed + i, 7) * 0.32);
    const [px, py] = [x + Math.cos(a) * len, y + Math.sin(a) * len + fall];
    ctx.moveTo(px + dot, py);
    ctx.arc(px, py, dot, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

/** A rocket on its way from a roof. `k` is how far it has come, 0 to 1. */
function drawRocket(ctx: Ctx, from: [number, number], to: [number, number], k: number) {
  const p = easeOut(k);
  const q = Math.max(0, p - 0.22 * (1.3 - k));
  const point = (n: number) =>
    [from[0] + (to[0] - from[0]) * n, from[1] + (to[1] - from[1]) * n] as const;
  const [hx, hy] = point(p);
  const [tx, ty] = point(q);
  const trail = ctx.createLinearGradient(tx, ty, hx, hy);
  trail.addColorStop(0, "rgba(255,200,120,0)");
  trail.addColorStop(1, "rgba(255,240,210,0.9)");
  ctx.strokeStyle = trail;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(hx, hy);
  ctx.stroke();
}

/** Centered text at the largest size that fits, up to `size`. */
function say(
  ctx: Ctx,
  f: Frame,
  s: string,
  y: number,
  size: number,
  color: string,
  { weight = 700, alpha = 1 } = {},
) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.font = `${weight} ${size}px ${f.fonts.text}`;
  const fitted = Math.min(size, (size * f.w * 0.88) / ctx.measureText(s).width);
  ctx.font = `${weight} ${fitted}px ${f.fonts.text}`;
  ctx.globalAlpha = clamp(alpha);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  // Dark air behind the letters, so they stay readable over the fireworks.
  ctx.shadowColor = NIGHT;
  ctx.shadowBlur = fitted * 0.5 * (ctx.getTransform().a || 1);
  ctx.fillStyle = color;
  ctx.fillText(s, f.w / 2, y);
  ctx.fillText(s, f.w / 2, y);
  ctx.restore();
}

/** Where the words go, from the top down. */
function words(f: Frame) {
  const top = f.top ?? 0;
  const tall = f.h - (f.inset ?? 0);
  const u = Math.min(f.w, (tall - top) * 0.78);
  // The count shares its height with the gates coming up below it.
  const c = Math.min(f.w, Math.max(200, (tall - top) * 0.64));
  const number = top + c * 0.375;
  const title = top + u * 0.07;
  const year = title + u * 0.38;
  const total = year + u * 0.125;
  return {
    u,
    count: { u: c, number, caption: number + c * 0.16, sub: number + c * 0.217 },
    end: { title, year, total, money: total + u * 0.062 },
    bottom: total + u * (f.show.dollars === null ? 0.04 : 0.1),
  };
}

/** The skyline from outside the gate, at the bottom of the picture. */
function outside(f: Frame): Omit<Scene, "light" | "march"> {
  const tall = f.h - (f.inset ?? 0);
  return {
    w: f.w,
    h: f.h,
    lift: f.inset ?? 0,
    stage: Math.min(tall * 0.38, f.w * 0.62),
    city: plan(f.show).city,
    year: f.show.year,
    t: RISE,
    inside: null,
    family: f.fonts.text,
  };
}

function drawCount(ctx: Ctx, f: Frame) {
  const beat = plan(f.show).beats[Math.floor(f.t)];
  const { count } = words(f);
  const { u } = count;
  say(ctx, f, beat.caption, count.caption, u * 0.08, SUN);
  const days = `${beat.active} ${beat.active === 1 ? "day" : "days"}`;
  say(ctx, f, beat.active ? days : "a quiet one", count.sub, u * 0.05, INK, { weight: 600 });
}

/** The drones: the count, then the new year. */
function drawSwarm(ctx: Ctx, f: Frame) {
  const { bursts, city } = plan(f.show);
  const base = outside(f);
  const place = layout(f.w, f.h - (base.lift ?? 0), base.stage, city.lots.length);
  const { count, end, u } = words(f);
  drawDrones(ctx, {
    t: f.t,
    count: COUNT,
    calm: f.calm,
    days: bursts.map((b) => ({
      at: b.at,
      when: b.seed / Math.max(1, f.show.levels.length - 1),
      roof: [
        f.w / 2 + lotX(place, b.lot) + place.slot / 2,
        place.ground - place.tall * city.lots[b.lot].height,
      ],
    })),
    x: f.w / 2,
    number: { foot: count.number, high: count.u * 0.33 },
    year: { foot: end.year, high: u * 0.265, text: String(f.show.year + 1) },
  });
}

/** The whole city from outside, with every day in the sky. */
function drawSkyline(ctx: Ctx, f: Frame) {
  const { bursts, lightAt } = plan(f.show);
  const done = f.t >= COUNT;
  const since = f.t - COUNT;
  const base = outside(f);
  const place = layout(f.w, f.h - (base.lift ?? 0), base.stage, base.city.lots.length);
  const scene: Scene = {
    ...base,
    sign: String(f.show.year + (done ? 1 : 0)),
    light: done ? () => 1.3 : (i) => clamp((f.t - lightAt[i]) / 0.3),
  };

  ctx.save();
  if (done && !f.calm) {
    // Still stepping back as you come out of the gate.
    const zoom = 1 + 0.3 * (1 - easeOut(since / 1.6));
    ctx.translate(f.w / 2, place.ground);
    ctx.scale(zoom, zoom);
    ctx.translate(-f.w / 2, -place.ground);
  }
  drawCity(ctx, scene);
  ctx.restore();
  if (!f.dry) drawWeather(ctx, { ...scene, t: f.calm ? 30 : 30 + Math.max(0, f.t) });

  const w = words(f);
  const high = (f.top ?? 0) * (f.brand ? 1.1 : 0.5);
  const low = place.ground - place.tall;
  // Smaller when there are more of them, so a full year still has dark sky in it.
  const room = Math.sqrt((f.w * (low - high)) / Math.max(24, bursts.length));
  for (const b of bursts) {
    const age = f.t - b.again;
    if (age < 0) continue;
    const x = f.w * (0.03 + b.x * 0.94);
    const y = high + b.y * (low - high);
    const r = room * (0.2 + 0.06 * b.level) * (0.65 + 0.95 * rnd(b.seed, 9) ** 2);
    const behind = y < w.bottom + r * 0.4 && Math.abs(x - f.w / 2) < w.u * 0.5 + r * 0.4;
    const grow = f.calm ? 1 : 0.2 + 0.8 * easeOut(age / 0.45);
    const flare = f.calm ? clamp(age / 0.4) : 1 + 0.6 * clamp(1 - age / 0.5);
    drawBurst(ctx, b, x, y, r * grow, null, (behind ? 0.16 : 0.95) * Math.min(1.05, flare));
  }

  if (!done) return;
  const { u, end } = w;
  const { show } = f;
  const late = (from: number) => (f.calm ? 1 : clamp((since - from) / 0.5));
  const title = f.poster?.title ?? `${f.sample ? "A sample" : "My"} ${show.year} with AI`;
  say(ctx, f, title, end.title, u * 0.058, INK, { weight: 600, alpha: late(0.4) });
  const total =
    f.poster?.line ??
    `${formatInt(show.days)} ${show.days === 1 ? "day" : "days"}. ${formatInt(show.prompts)} ${show.prompts === 1 ? "prompt" : "prompts"}.`;
  say(ctx, f, total, end.total, u * 0.078, SUN, { alpha: late(0.6) });
  if (show.dollars !== null && !f.poster) {
    const over = show.dollarDays === null ? "" : `, over ${formatInt(show.dollarDays)} days`;
    const money = `$${formatInt(show.dollars)} of AI coding at API prices${over}`;
    say(ctx, f, money, end.money, u * 0.043, INK, { weight: 600, alpha: late(0.9) });
  }
}

/** The walk down the avenue. */
function drawWalk(ctx: Ctx, f: Frame) {
  const { bursts, city, lightAt, gates } = plan(f.show);
  const at = camera(f.t);
  const scene: Scene = {
    ...outside(f),
    inside: Math.max(0, f.t + RUN_UP),
    march: { at, gates },
    // A flash as each one comes on.
    light: (i) => {
      const on = f.t - lightAt[i];
      return on < 0 ? 0 : on < 0.12 ? (on / 0.12) * 1.6 : 1 + 0.6 * clamp(1 - (on - 0.12) / 0.4);
    },
  };
  drawCity(ctx, scene);

  const { w, h } = f;
  const horizon = h * MARCH_HORIZON;
  const top = (f.top ?? 0) * (f.brand ? 1.4 : 0.5);
  const u = Math.min(w, h * 0.72);
  for (const b of bursts) {
    if (!b.best) continue;
    const age = f.t - b.at;
    if (age < -0.34 || age > 1.5) continue;
    // To the left and right in turn, clear of the number.
    const turn = Math.floor(b.at) % 2 ? 1 : -1;
    const x0 = w / 2 + turn * Math.min(w * 0.36, h * 0.52) * (0.85 + 0.3 * b.x);
    const y0 = top + (0.15 + 0.6 * b.y) * (horizon * 0.66 - top);
    if (age < 0) {
      // From the roof line of its building's side of the street.
      const side = b.lot % 2 ? 1 : -1;
      const roof = city.lots[b.lot]?.height ?? 0.5;
      const x = w / 2 + side * Math.min(w * 0.47, h * (0.24 + 0.2 * rnd(b.seed, 8)));
      drawRocket(ctx, [x, horizon * (1 - 0.3 * roof)], [x0, y0], 1 + age / 0.34);
      continue;
    }
    // Drifts outward as you walk toward it.
    const near = 9 / (9 - PACE * age);
    const x = w / 2 + (x0 - w / 2) * near;
    const y = horizon + (y0 - horizon) * near;
    drawBurst(ctx, b, x, y, u * (0.09 + 0.016 * b.level) * near, age);
  }
  if (!f.dry) drawWeather(ctx, { ...scene, t: 30 + f.t });
}

export function drawFrame(ctx: Ctx, f: Frame) {
  const { w, h, t } = f;
  ctx.save();
  ctx.lineCap = "butt";
  if (t >= COUNT || t <= -RUN_UP || f.calm) drawSkyline(ctx, f);
  else drawWalk(ctx, f);
  drawSwarm(ctx, f);
  if (t >= 0 && t < COUNT) drawCount(ctx, f);

  // One wash of light, on the way out of the last gate.
  const wash = t < COUNT ? clamp((t - COUNT + 0.3) / 0.3) ** 2 : 1 - easeOut((t - COUNT) / 0.7);
  if (!f.calm && wash > 0) {
    ctx.globalAlpha = wash * 0.8;
    ctx.fillStyle = "#ffc4de";
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  if (f.brand) {
    const y = (f.top ?? 0) - 38;
    drawLogo(ctx, 40, y, 26);
    ctx.font = `600 15px ${f.fonts.text}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = SOFT;
    ctx.fillText(SITE, w - 40, y + 19);
  }
  ctx.restore();
}

/** What moves before the start and after the end: rain and traffic, over a kept picture. */
export function drawRest(ctx: Ctx, f: Frame, seconds: number) {
  drawWeather(ctx, { ...outside(f), t: seconds });
}
