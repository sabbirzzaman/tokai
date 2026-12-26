import { ROOF, WORDMARK } from "../brand";
import { formatInt } from "../format";
import { beats, type Show } from "./show";

/**
 * Draws one frame of the countdown. The player, the still image and the video
 * all go through here, so they always match. Same inputs, same picture.
 *
 * 0 to 12 s: one month (or week) a second. Each active day launches a rocket
 * that bursts, bigger on busier days. From 12 s the new year appears, every
 * day lights up once more and stays, and the picture settles by END.
 */

export const COUNT = 12;
export const END = 16;

const COLORS = ["#FFC83D", "#FF4D8D", "#2BD99F", "#8F80FF", "#FFFFFF"];
const SITE = "usetokai.vercel.app";

export type Frame = {
  w: number;
  h: number;
  /** Seconds since the start. Negative is an empty sky; END or more is the poster. */
  t: number;
  show: Show;
  /** CSS font family for all text. */
  family: string;
  /** Pixels at the bottom to keep clear for buttons. */
  inset?: number;
  sample?: boolean;
};

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

type Burst = {
  /** When it goes off during the count, and again in the finale. */
  at: number;
  again: number;
  x: number;
  y: number;
  level: number;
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

const cache = new WeakMap<Show, { bursts: Burst[]; beats: ReturnType<typeof beats> }>();

function plan(show: Show) {
  const hit = cache.get(show);
  if (hit) return hit;
  const list = beats(show);
  const bursts: Burst[] = [];
  list.forEach((beat, i) => {
    let k = 0;
    for (let day = beat.from; day < beat.to; day++) {
      const level = show.levels[day];
      if (!level) continue;
      const c = Math.floor(rnd(day, 1) * COLORS.length);
      // Neighbouring days land apart: step across the sky by the golden ratio.
      const across = (bursts.length * 0.618034 + rnd(day, 2) * 0.12) % 1;
      bursts.push({
        at: i + 0.3 + (0.6 * k) / Math.max(1, beat.active - 1 || 1),
        again: COUNT + 0.1 + rnd(day, 3) * 1.5,
        x: 0.08 + across * 0.84,
        y: 0.06 + rnd(day, 4) * 0.94,
        level,
        color: COLORS[c],
        color2: COLORS[(c + 1 + Math.floor(rnd(day, 5) * 3)) % COLORS.length],
        seed: day,
      });
      k++;
    }
  });
  const out = { bursts, beats: list };
  cache.set(show, out);
  return out;
}

/** A firework made of pen strokes. `age` null draws it frozen, fully open. */
function drawBurst(ctx: Ctx, b: Burst, x: number, y: number, r: number, age: number | null) {
  const rays = 7 + b.level * 2;
  const open = age === null ? 1 : easeOut(age / 0.55);
  const fade = age === null ? 0.9 : clamp(1 - Math.pow(age / 1.5, 2));
  if (fade <= 0) return;
  const fall = age === null ? 0 : r * 0.22 * age * age;
  const from = age === null ? 0.38 : 0.12 + 0.7 * easeOut(age / 1.3);
  ctx.globalAlpha = fade;
  ctx.lineWidth = Math.max(1, r * 0.055);
  for (const second of [false, true]) {
    ctx.strokeStyle = second ? b.color2 : b.color;
    ctx.beginPath();
    for (let i = 0; i < rays; i++) {
      if ((i % 3 === 0) !== second) continue;
      const a = ((i + rnd(b.seed + i, 6) * 0.5) / rays) * Math.PI * 2;
      const len = r * open * (0.78 + rnd(b.seed + i, 7) * 0.34);
      const inner = Math.min(from, 0.94) * len;
      ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner + fall);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len + fall);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function setFont(ctx: Ctx, family: string, size: number, weight: number) {
  ctx.font = `${weight} ${size}px ${family}`;
  // Bricolage's condensed width, where the browser supports it on canvas.
  if ("fontStretch" in ctx) ctx.fontStretch = weight >= 800 ? "condensed" : "normal";
}

/** Draws centered text at the largest size that fits, up to `size`. */
function text(
  ctx: Ctx,
  f: Frame,
  s: string,
  y: number,
  size: number,
  opts: { color: string; weight?: number; alpha?: number; scale?: number; x?: number },
) {
  const { color, weight = 800, alpha = 1, scale = 1, x = f.w / 2 } = opts;
  if (alpha <= 0) return;
  setFont(ctx, f.family, size, weight);
  const wide = ctx.measureText(s).width;
  const fitted = Math.min(size, (size * f.w * 0.88) / wide) * scale;
  setFont(ctx, f.family, fitted, weight);
  ctx.globalAlpha = clamp(alpha);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(s, x, y);
  ctx.globalAlpha = 1;
}

/** The running count at the bottom: one stroke per active day, in fives. */
function drawTally(ctx: Ctx, f: Frame, count: number, total: number, bottom: number, u: number) {
  const groups = Math.ceil(total / 5);
  const maxWidth = Math.min(f.w * 0.84, u * 1.1);
  const perRow = Math.max(10, Math.ceil(groups / 3));
  const pitch = Math.min(u * 0.052, maxWidth / Math.min(perRow, groups));
  const gh = pitch * 0.82;
  const rows = Math.ceil(groups / perRow);
  const rowHeight = gh * 1.4;
  ctx.lineWidth = Math.max(1, pitch * 0.085);
  for (const slash of [false, true]) {
    ctx.strokeStyle = slash ? "#FFC83D" : "rgba(255,255,255,0.85)";
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const isSlash = i % 5 === 4;
      if (isSlash !== slash) continue;
      const g = Math.floor(i / 5);
      const row = Math.floor(g / perRow);
      const inRow = Math.min(perRow, groups - row * perRow);
      const x0 = f.w / 2 - (inRow * pitch) / 2 + (g % perRow) * pitch + pitch * 0.14;
      const y0 = bottom - (rows - row) * rowHeight + (rowHeight - gh);
      const bend = (rnd(i, 8) - 0.5) * pitch * 0.07;
      if (isSlash) {
        ctx.moveTo(x0 - pitch * 0.08, y0 + gh * 0.76);
        ctx.lineTo(x0 + pitch * 0.76, y0 + gh * 0.22);
      } else {
        const x = x0 + (i % 5) * pitch * 0.21;
        ctx.moveTo(x + bend, y0);
        ctx.lineTo(x - bend, y0 + gh);
      }
    }
    ctx.stroke();
  }
  return rows * rowHeight;
}

function drawLogo(ctx: Ctx, x: number, y: number, height: number, alpha: number) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha);
  ctx.translate(x, y);
  ctx.scale(height / 64, height / 64);
  ctx.fillStyle = "#6E8BFF";
  ctx.fill(new Path2D(ROOF));
  ctx.fillStyle = "#F26A1B";
  ctx.fillRect(11, 28, 42, 6);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(16, 19, 8, 40);
  ctx.fillRect(40, 19, 8, 40);
  ctx.translate(77, 50);
  ctx.fill(new Path2D(WORDMARK));
  ctx.restore();
}

export function drawFrame(ctx: Ctx, f: Frame) {
  const { w, h, t, show } = f;
  const p = plan(show);
  const tall = h - (f.inset ?? 0);
  // One unit that looks right on a phone, a post and a wide screen.
  const u = Math.min(w, tall * 0.72);

  ctx.save();
  ctx.lineCap = "round";
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#0C0927");
  sky.addColorStop(1, "#251C6B");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#FFFFFF";
  for (let i = 0; i < 70; i++) {
    ctx.globalAlpha = 0.12 + rnd(i, 9) * 0.3;
    const s = Math.max(1, u * 0.0022 * (0.6 + rnd(i, 10)));
    ctx.fillRect(rnd(i, 11) * w, rnd(i, 12) * h * 0.72, s, s);
  }
  ctx.globalAlpha = 1;

  // From the bottom up: tally, words, sky.
  const margin = u * 0.07;
  const bottom = tall - margin;
  const done = t >= COUNT;
  const count = p.bursts.filter((b) => b.at <= t).length;
  const footer = u * 0.075;
  const tallyBottom = bottom - footer;
  const tallyHeight = drawTally(ctx, f, count, p.bursts.length, tallyBottom, u);
  const wordsBottom = tallyBottom - tallyHeight - u * 0.045;

  const big = u * (done ? 0.42 : 0.5);
  const captionSize = u * 0.082;
  const sub = u * 0.05;
  const captionY = wordsBottom - (show.dollars !== null || !done ? sub * 1.35 : 0);
  const headY = captionY - captionSize * 1.15;
  const numberY = done ? headY - u * 0.095 : captionY - captionSize * 1.35;

  const skyTop = u * 0.16;
  const skyBottom = Math.max(skyTop + u * 0.2, numberY - big * 0.82 - u * 0.1);
  // On a wide screen the sky also runs down both sides of the words.
  const sideBottom = Math.max(skyBottom, tall * 0.74);
  const at = (b: Burst) => {
    const x = b.x * w;
    const beside = Math.abs(x - w / 2) > u * 0.72;
    return { x, y: skyTop + b.y * ((beside ? sideBottom : skyBottom) - skyTop) };
  };
  const radius = (level: number) => u * (0.05 + 0.021 * level);
  // A full year of frozen fireworks needs smaller ones than a quiet year.
  const sides = Math.max(0, w - u * 1.44) * (sideBottom - skyBottom);
  const area = w * (skyBottom - skyTop) + sides;
  const room = clamp(Math.sqrt((60 * area) / (u * u * p.bursts.length)), 0.4, 1);

  for (const b of p.bursts) {
    const { x, y } = at(b);
    if (!done) {
      const age = t - b.at;
      if (age > -0.3 && age < 0) {
        // The rocket: one pen stroke going up.
        const k = 1 + age / 0.3;
        const from = tallyBottom - tallyHeight;
        const head = from + (y - from) * easeOut(k);
        ctx.globalAlpha = 0.75;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = Math.max(1, u * 0.005);
        ctx.beginPath();
        ctx.moveTo(x, head);
        ctx.lineTo(x, Math.min(from, head + u * 0.07 * (1.2 - k)));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (age >= 0 && age < 1.5) drawBurst(ctx, b, x, y, radius(b.level), age);
      continue;
    }
    // Bursts still falling from the last seconds of the count.
    if (t - b.at < 1.5) drawBurst(ctx, b, x, y, radius(b.level), t - b.at);
    const age = t - b.again;
    if (age < 0) continue;
    const r = radius(b.level) * 0.62 * room;
    if (age < 0.45) {
      const grow = easeOut(age / 0.45);
      drawBurst(ctx, b, x, y, r * (0.2 + 0.8 * grow), null);
    } else drawBurst(ctx, b, x, y, r, null);
  }

  if (t >= 0 && !done) {
    const i = Math.floor(t);
    const into = t - i;
    const beat = p.beats[i];
    const pop = 1 + 0.14 * (1 - easeOut(into / 0.28));
    text(ctx, f, String(COUNT - i), numberY, big, { color: "#FFFFFF", scale: pop });
    text(ctx, f, beat.caption, captionY, captionSize, { color: "#FFC83D" });
    text(
      ctx,
      f,
      beat.active === 0 ? "a quiet one" : `${beat.active} ${beat.active === 1 ? "day" : "days"}`,
      captionY + sub * 1.25,
      sub,
      { color: "rgba(255,255,255,0.72)", weight: 500 },
    );
  }

  if (done) {
    const since = t - COUNT;
    const pop = 1 + 0.2 * (1 - easeOut(since / 0.4));
    text(ctx, f, `My ${show.year} with AI`, headY, u * 0.056, {
      color: "rgba(255,255,255,0.85)",
      weight: 500,
      alpha: (since - 0.4) / 0.5,
    });
    text(ctx, f, String(show.year + 1), numberY, big, { color: "#FFFFFF", scale: pop });
    const total = `${formatInt(show.days)} ${show.days === 1 ? "day" : "days"}. ${formatInt(show.prompts)} ${show.prompts === 1 ? "prompt" : "prompts"}.`;
    text(ctx, f, total, captionY, captionSize, { color: "#FFC83D", alpha: (since - 0.5) / 0.5 });
    if (show.dollars !== null) {
      const over = show.dollarDays === null ? "" : `, over ${formatInt(show.dollarDays)} days`;
      text(
        ctx,
        f,
        `$${formatInt(show.dollars)} of AI coding at API prices${over}`,
        captionY + sub * 1.25,
        sub * 0.86,
        { color: "rgba(255,255,255,0.8)", weight: 500, alpha: (since - 0.9) / 0.5 },
      );
    }
    const late = (since - 1.4) / 0.6;
    const logo = u * 0.062;
    const siteSize = u * 0.034;
    drawLogo(ctx, w / 2 - u * 0.42, bottom - logo * 0.9, logo, late);
    setFont(ctx, f.family, siteSize, 500);
    ctx.globalAlpha = clamp(late) * 0.75;
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "right";
    ctx.fillText(f.sample ? "Sample data" : SITE, w / 2 + u * 0.42, bottom - logo * 0.18);
  }
  ctx.restore();
}
