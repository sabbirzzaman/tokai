import { SITE } from "../brand";
import { drawLogo } from "../canvas-art";
import { buildCity } from "../city/city";
import {
  alpha as tint,
  APPROACH,
  dimSign,
  drawCity,
  drawWeather,
  layout,
  LENGTH,
  lightOf,
  MARCH_HORIZON,
  mix,
  RISE,
  type Scene,
} from "../city/draw";
import { formatInt } from "../format";
import { drawBeams, makeBeams, prepareBeams } from "./beams";
import { drawHologram, drawReflection, prepare, type Hologram } from "./hologram";
import { beats, type Show } from "./show";

/**
 * Draws one frame of the countdown. The player, the still image and the video
 * all go through here, so they always match. Same inputs, same picture.
 *
 * Before 0 the city has no power and you stand at its gate. From 0 to 12 s you
 * walk down the avenue. Each second is a hologram of the number and a month
 * (or week) whose buildings get their power back. Just before 12 s everything
 * cuts out. Then the power surges back: the whole skyline is lit, and every
 * active day is a beam of light under the new year. It settles by END.
 *
 * Sizes are CSS pixels: scale the context first for dense screens.
 */

export const COUNT = 12;
export const END = 16;
/** Seconds before the count when the walk to the gate begins. */
export const RUN_UP = APPROACH;
/** When the power cuts out, for the last moment before midnight. */
export const CUT = COUNT - 0.4;

const CYAN = "#35dcff";
const PINK = "#ff4a9b";
const INK = "#eef0fb";
const SOFT = "#c3c7e2";
const SUN = "#ffc83d";
const NIGHT = "#07070f";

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
  /** Leaves out what never stands still, for a picture that `drawRest` goes over. */
  dry?: boolean;
};

type Ctx = CanvasRenderingContext2D;

/** Repeatable pseudo-random number from 0 to 1. */
function rnd(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const easeOut = (p: number) => 1 - Math.pow(1 - clamp(p), 3);

/** How far down the avenue the camera is at a moment of the count. */
export function camera(t: number): number {
  if (t <= 0) return Math.max(0, 1 + t / RUN_UP) ** 2.2;
  return 1 + (LENGTH / COUNT) * Math.min(t, COUNT);
}

function makePlan(show: Show) {
  const city = buildCity(show);
  // The buildings of a second come on one after the other.
  const lightAt = city.lots.map(() => 0);
  for (let b = 0; b < COUNT; b++) {
    const mine = city.lots.flatMap((lot, i) => (lot.beat === b ? [i] : []));
    mine.forEach((i, k) => (lightAt[i] = b + 0.06 + (0.4 * k) / mine.length));
  }
  return { city, beats: beats(show), beams: makeBeams(show, city), lightAt };
}

const cache = new WeakMap<Show, ReturnType<typeof makePlan>>();

export function plan(show: Show) {
  const made = cache.get(show) ?? makePlan(show);
  cache.set(show, made);
  return made;
}

/** How much power a building has at a moment of the count. Above 1 is a flash. */
export function power(t: number, on: number): number {
  const since = t - on;
  if (since < 0 || t >= CUT) return 0;
  return since < 0.08 ? (since / 0.08) * 1.7 : 1 + 0.7 * clamp(1 - (since - 0.08) / 0.5);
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
  // Dark air behind the letters, so they stay readable over the lights.
  ctx.shadowColor = NIGHT;
  ctx.shadowBlur = fitted * 0.6 * (ctx.getTransform().a || 1);
  ctx.fillStyle = color;
  ctx.fillText(s, f.w / 2, y);
  ctx.fillText(s, f.w / 2, y);
  ctx.restore();
}

/** Where the number and the words go. */
function words(f: Frame) {
  const top = f.top ?? 0;
  const tall = f.h - (f.inset ?? 0);
  const horizon = f.h * MARCH_HORIZON;
  const c = Math.min(f.w, f.h * 0.8);
  const u = Math.min(f.w, (tall - top) * 0.95);
  const title = top + u * 0.06;
  const high = Math.min(f.w * 0.26, u * 0.3);
  const foot = title + high + u * 0.075;
  const end = { u, title, high, foot, total: foot + u * 0.1, money: foot + u * 0.158 };
  const count = f.calm
    ? { u, high, foot }
    : {
        u: c,
        high: Math.min(c * 0.5, (horizon - top) * 0.8),
        foot: top + (horizon - top) * 0.86,
      };
  return { count, end, horizon };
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

/** The number of a second, 0 to 11. */
function numberSign(f: Frame, second: number): Hologram {
  const { count } = words(f);
  return {
    text: String(COUNT - second),
    font: f.fonts.text,
    x: f.w / 2,
    foot: count.foot,
    high: count.high,
    from: CYAN,
    to: mix(lightOf((second + 0.5) / COUNT), PINK, 0.25),
  };
}

/** Next year, over the skyline. */
function yearSign(f: Frame): Hologram {
  const { foot, high } = words(f).end;
  const text = String(f.show.year + 1);
  return { text, font: f.fonts.text, x: f.w / 2, foot, high, from: CYAN, to: PINK };
}

/** The number, its month, and how much of the city has power. */
function drawCount(ctx: Ctx, f: Frame) {
  const { count } = words(f);
  const { u, foot } = count;
  const second = clamp(Math.floor(f.t), 0, COUNT - 1);
  const into = f.t - second;
  const off = f.calm ? 0 : clamp((f.t - CUT + 0.14) / 0.14);
  const sign = numberSign(f, second);
  if (f.calm) {
    drawHologram(ctx, { ...sign, light: clamp(into / 0.25) });
  } else {
    // Breaks up as it changes, and once more, lightly, on the way.
    const glitch = into < 0.24 ? 1 - into / 0.24 : into > 0.62 && into < 0.7 ? 0.35 : 0;
    drawHologram(ctx, {
      ...sign,
      glitch: Math.max(glitch, off),
      seed: Math.floor(f.t * 18),
      light: clamp((f.t + 0.1) / 0.1) * (off < 1 ? 1 : 0),
      open: 1 - 0.97 * off ** 2,
      scan: f.t,
    });
    // The next one is made ahead, between two changes.
    if (into > 0.4) prepare(ctx, second < COUNT - 1 ? numberSign(f, second + 1) : yearSign(f));
  }

  const alpha = 1 - off;
  if (f.t < 0 || alpha <= 0) return;
  say(ctx, f, plan(f.show).beats[second].caption, foot + u * 0.09, u * 0.066, "#ffffff", { alpha });
  const bar = u * 0.36;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < COUNT; i++) {
    ctx.fillStyle = i <= second ? lightOf(i / (COUNT - 1)) : "rgba(120,125,170,0.28)";
    const x = f.w / 2 - bar / 2 + (i * bar) / COUNT;
    ctx.fillRect(x, foot + u * 0.125, bar / COUNT - 3, u * 0.014);
  }
  ctx.restore();
}

/** Draws next year. `seconds` runs on after the end, for a glitch now and then. */
function drawYear(ctx: Ctx, f: Frame, seconds: number | null) {
  const since = f.t - COUNT;
  const on = f.calm ? 1 : clamp((since - 0.3) / 0.18);
  const start = f.calm ? 0 : clamp(1 - (since - 0.3) / 0.7);
  const hiccup = seconds !== null && seconds % 7 < 0.2 ? 0.5 : 0;
  drawHologram(ctx, {
    ...yearSign(f),
    glitch: since < 1.1 ? start : hiccup,
    seed: Math.floor((seconds ?? f.t) * 18),
    light: f.calm ? clamp(since / 0.4) : on,
    open: 0.03 + 0.97 * easeOut(on),
  });
}

/** The whole city from outside: dark before the count, and all lit after it. */
function drawSkyline(ctx: Ctx, f: Frame) {
  const { beams, city, lightAt } = plan(f.show);
  const done = f.t >= COUNT;
  const since = f.t - COUNT;
  const base = outside(f);
  const place = layout(f.w, f.h - (base.lift ?? 0), base.stage, city.lots.length);
  const half = city.lots.length / 2;
  const scene: Scene = {
    ...base,
    sign: String(f.show.year + (done ? 1 : 0)),
    light: (i) => {
      if (f.calm) return done ? 1.4 : clamp((f.t - lightAt[i]) / 0.3);
      // The power comes back from the gate outward.
      const on = since - (Math.abs(i + 0.5 - half) / half) * 0.6;
      return on < 0 ? 0 : 1.4 + 0.6 * clamp(1 - on / 0.5);
    },
  };

  const scale = ctx.getTransform().a || 1;
  ctx.save();
  if (done && !f.calm) {
    // Still stepping back as the lights come on.
    const zoom = 1 + 0.3 * (1 - easeOut(since / 1.6));
    ctx.translate(f.w / 2, place.ground);
    ctx.scale(zoom, zoom);
    ctx.translate(-f.w / 2, -place.ground);
  }
  drawCity(ctx, scene);
  if (done) drawBeams(ctx, beams, { city, place, w: f.w, h: f.h }, scale, since, f.calm);
  ctx.restore();
  if (!f.dry) drawWeather(ctx, { ...scene, t: f.calm ? 30 : 30 + Math.max(0, f.t) });
  if (!done) return;

  const { u, title, high, foot, total, money } = words(f).end;
  const { show } = f;
  const late = (from: number) => (f.calm ? 1 : clamp((since - from) / 0.5));
  // Darker air behind the words.
  ctx.save();
  ctx.translate(f.w / 2, foot - high * 0.35);
  ctx.scale(1, f.h > f.w ? 0.62 : 0.5);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, high * 2.7);
  shade.addColorStop(0, tint(NIGHT, 0.86));
  shade.addColorStop(0.55, tint(NIGHT, 0.66));
  shade.addColorStop(1, tint(NIGHT, 0));
  ctx.globalAlpha = late(0.1);
  ctx.fillStyle = shade;
  ctx.fillRect(-high * 2.7, -high * 2.7, high * 5.4, high * 5.4);
  ctx.restore();

  if (!f.dry) drawYear(ctx, f, null);
  const heading = f.poster?.title ?? `${f.sample ? "A sample" : "My"} ${show.year} with AI`;
  say(ctx, f, heading, title, u * 0.05, INK, { weight: 600, alpha: late(0.7) });
  const line =
    f.poster?.line ??
    `${formatInt(show.days)} ${show.days === 1 ? "day" : "days"}. ${formatInt(show.prompts)} ${show.prompts === 1 ? "prompt" : "prompts"}.`;
  say(ctx, f, line, total, u * 0.066, SUN, { alpha: late(0.9) });
  // Left out on a low screen, where it would run into the gate.
  const clear = money + u * 0.08 < place.ground - place.gate;
  if (show.dollars !== null && !f.poster && clear) {
    const over = show.dollarDays === null ? "" : `, over ${formatInt(show.dollarDays)} days`;
    const value = `$${formatInt(show.dollars)} of AI coding at API prices${over}`;
    say(ctx, f, value, money, u * 0.04, INK, { weight: 600, alpha: late(1.2) });
  }
}

/** The projector in the street: its rings, its light, and the number in the wet road. */
function drawProjector(ctx: Ctx, f: Frame, on: number) {
  const { w, h, t } = f;
  const { count, horizon } = words(f);
  const { u, high, foot } = count;
  const second = clamp(Math.floor(t), 0, COUNT - 1);
  const color = lightOf((second + 0.5) / COUNT);
  const y = horizon + (h - (f.inset ?? 0) * 0.6 - horizon) * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = on;
  // The light of the month that's coming on, on both sides of the street.
  const surge = 0.16 + 0.2 * clamp(1 - (t - second) / 0.7);
  for (const side of [-1, 1]) {
    const [ax, ay] = [w / 2 + side * w * 0.36, horizon * 0.8];
    const air = ctx.createRadialGradient(ax, ay, 0, ax, ay, u * 0.6);
    air.addColorStop(0, tint(color, surge));
    air.addColorStop(1, tint(color, 0));
    ctx.fillStyle = air;
    ctx.fillRect(ax - u * 0.6, ay - u * 0.6, u * 1.2, u * 1.2);
  }
  // Sparks from the lines, drifting past as you walk.
  ctx.fillStyle = mix(color, "#ffffff", 0.6);
  for (let i = 0; i < 60; i++) {
    const p = (rnd(i, 60) + Math.max(0, t) * (0.35 + 0.3 * rnd(i, 61))) % 1;
    const out = 0.08 + p * 0.5;
    const x = w / 2 + (i % 2 ? 1 : -1) * w * out;
    const up = rnd(i, 62) ** 2 * u * 0.55 * (0.3 + p);
    const d = u * (0.0024 + 0.006 * rnd(i, 64) ** 3);
    ctx.globalAlpha = on * Math.sin(p * Math.PI) * (0.3 + 0.7 * rnd(i, 63));
    ctx.fillRect(x, horizon + (h - horizon) * out * 0.5 - up, d, d);
  }

  ctx.globalAlpha = on;
  const cone = ctx.createLinearGradient(0, y, 0, foot - high);
  cone.addColorStop(0, tint(color, 0.42));
  cone.addColorStop(0.5, tint(color, 0.1));
  cone.addColorStop(1, tint(color, 0));
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(w / 2 - u * 0.1, y);
  ctx.lineTo(w / 2 - high * 0.62, foot - high);
  ctx.lineTo(w / 2 + high * 0.62, foot - high);
  ctx.lineTo(w / 2 + u * 0.1, y);
  ctx.fill();
  // Rings run outward from it with every second.
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const p = (Math.max(0, t) + i / 3) % 1;
    const r = u * (0.12 + 0.24 * p);
    ctx.strokeStyle = tint(color, 0.9 * (1 - p));
    ctx.beginPath();
    ctx.ellipse(w / 2, y, r, r * 0.13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  drawReflection(ctx, { ...numberSign(f, second), light: on }, y + 4, (h - y) * 0.85, t);
}

/** The walk down the avenue. */
function drawWalk(ctx: Ctx, f: Frame) {
  const { w, h, t } = f;
  const { city, beams, lightAt } = plan(f.show);
  const base = outside(f);
  const scene: Scene = {
    ...base,
    inside: Math.max(0, t + RUN_UP),
    march: { at: camera(t) },
    light: (i) => power(t, lightAt[i]),
  };
  drawCity(ctx, scene);

  // No power at the end of the street either.
  const { horizon } = words(f);
  const far = Math.min(w, h * 0.8) * 0.55;
  const dark = ctx.createRadialGradient(w / 2, horizon, 0, w / 2, horizon, far);
  dark.addColorStop(0, tint("#070712", 0.72 * clamp((t + 0.4) / 0.4)));
  dark.addColorStop(1, tint("#070712", 0));
  ctx.fillStyle = dark;
  ctx.fillRect(w / 2 - far, horizon - far, far * 2, far * 2);

  const cut = clamp((t - CUT + 0.05) / 0.05);
  const on = clamp((t + 0.1) / 0.1) * (1 - cut);
  if (on > 0) drawProjector(ctx, f, on);
  if (!f.dry) drawWeather(ctx, { ...scene, t: 30 + t });
  if (cut > 0) {
    ctx.fillStyle = tint(NIGHT, 0.82 * cut);
    ctx.fillRect(0, 0, w, h);
  }
  // The beams are made ready for midnight, a few with every frame.
  if (t > 0.5) {
    const place = layout(w, h - (base.lift ?? 0), base.stage, city.lots.length);
    prepareBeams(beams, { city, place, w, h }, ctx.getTransform().a || 1, 2);
  }
}

export function drawFrame(ctx: Ctx, f: Frame) {
  const { w, h, t } = f;
  ctx.save();
  ctx.lineCap = "butt";
  if (t >= COUNT || t <= -RUN_UP || f.calm) drawSkyline(ctx, f);
  else drawWalk(ctx, f);
  if (t < COUNT && t >= (f.calm ? 0 : -0.1)) drawCount(ctx, f);

  // One surge of light, as the power comes back.
  const surge = t < COUNT || f.calm ? 0 : 1 - easeOut((t - COUNT) / 0.5);
  if (surge > 0) {
    ctx.fillStyle = tint("#bfe4ff", surge * 0.5);
    ctx.fillRect(0, 0, w, h);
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

/** What moves before the start and after the end, over a kept picture that is `dry`. */
export function drawRest(ctx: Ctx, f: Frame, seconds: number) {
  const scene = outside(f);
  drawWeather(ctx, { ...scene, t: seconds });
  if (f.t >= COUNT) return drawYear(ctx, f, seconds);
  // The gate's sign has a bad connection: two short dips, then a rest.
  const at = seconds % 4;
  if (at < 0.09 || (at > 0.4 && at < 0.55)) dimSign(ctx, scene, 0.8);
}
