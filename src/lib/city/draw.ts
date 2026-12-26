import type { City, Lot } from "./city";
import { drawSign, signWidth } from "./glyphs";

/**
 * Draws the city at night, in the rain, on a small canvas meant to be scaled
 * up without smoothing, so one canvas pixel is one visible square.
 *
 * From outside, the year is a skyline: the first half left of the gate, the
 * second half right. Through the gate runs an avenue with the same weeks on
 * both sides in order, and `travel` moves the camera down it to next year.
 * Same inputs, same picture, so pages and images can share it.
 */

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type Scene = {
  /** Canvas size in its own (large) pixels. */
  w: number;
  h: number;
  /** How much of the canvas, from the top, is on screen during the walk. */
  view?: number;
  /** Height at the bottom that belongs to the skyline and street, in those pixels. */
  stage: number;
  city: City;
  /** The year on the gate. The sign at the end of the avenue is the next one. */
  year: number;
  /** Seconds since the scene opened: rain, traffic, and the city rising. */
  t: number;
  /** Seconds since the person walked in, or null while outside. */
  inside: number | null;
  /** 0 to 1, how brightly the gate glows. */
  invite?: number;
};

/** Seconds for the city to rise, to reach the gate, and to walk the avenue. */
export const RISE = 1.8;
export const APPROACH = 1.8;
export const WALK = 9;

const SKY = [
  "#090418",
  "#0f0626",
  "#1a0a3a",
  "#2c0f52",
  "#4d1566",
  "#86206f",
  "#cf3a77",
  "#ff7d6b",
];
const HAZE = "#5a1a66";
const NIGHT = "#0c0720";
const BODIES = ["#1d1450", "#25145a", "#2e1558", "#171b52", "#33144f"];
const NEONS = ["#2fe6ff", "#ff4fa0", "#ffc04d", "#9a86ff"];
const DARK_WINDOW = "#3b2d78";

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const smooth = (p: number) => clamp(p) ** 2 * (3 - 2 * clamp(p));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** Repeatable pseudo-random number from 0 to 1. */
function rnd(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixes = new Map<string, string>();
/** Fades a color into the haze. Steps, so distance reads as flat bands. */
function fog(color: string, amount: number): string {
  const step = Math.round(clamp(amount) * 8);
  if (!step) return color;
  const key = color + step;
  let out = mixes.get(key);
  if (!out) {
    const b = rgb(HAZE);
    out = `rgb(${rgb(color)
      .map((n, i) => Math.round(lerp(n, b[i], step / 8)))
      .join(",")})`;
    mixes.set(key, out);
  }
  return out;
}

export type Layout = {
  ground: number;
  gate: number;
  gap: number;
  slot: number;
  half: number;
  tall: number;
};

/** Where things stand from outside. Also places the button over the gate. */
export function layout(w: number, h: number, stage: number, lots: number): Layout {
  const half = Math.ceil(lots / 2);
  const gate = Math.round(Math.min(stage * 0.52, w * 0.2));
  const gap = Math.round(gate * 1.3);
  const slot = Math.max(1, Math.min(12, Math.floor((w * 0.49 - gap / 2) / half)));
  return {
    ground: Math.round(h - stage * 0.25),
    gate,
    gap,
    slot,
    half,
    tall: Math.min(stage * 0.66, slot * half * 0.62),
  };
}

let backdrop: { key: string; canvas: HTMLCanvasElement } | null = null;

/** The sky down to the horizon: dithered bands, with far towers in the haze. */
function sky(w: number, h: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (backdrop?.key === key) return backdrop.canvas;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(w, h);
  const colors = SKY.map(rgb);
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < h; y++) {
    // Most of the sky stays dark, for the words; the glow hugs the horizon.
    const p = (y / h) ** 2.4 * (colors.length - 1);
    for (let x = 0; x < w; x++) {
      const up = p % 1 > (bayer[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? 1 : 0;
      const c = colors[Math.min(colors.length - 1, Math.floor(p) + up)];
      image.data.set([c[0], c[1], c[2], 255], (y * w + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  for (const [salt, tall, alpha] of [
    [1, 0.42, 0.34],
    [2, 0.28, 0.5],
  ] as const) {
    ctx.fillStyle = `rgba(58,18,92,${alpha})`;
    let x = -4;
    for (let i = 0; x < w; i++) {
      const wide = 8 + Math.floor(rnd(i, salt) * 16);
      const high = Math.round(h * tall * (0.35 + 0.65 * rnd(i, salt + 10)));
      ctx.fillRect(x, h - high, wide, high);
      x += wide + Math.floor(rnd(i, salt + 20) * 8);
    }
  }
  backdrop = { key, canvas };
  return canvas;
}

type Look = { body: string; neon: string; second: string; roof: number; sign: boolean };

function look(i: number, height: number): Look {
  const n = Math.floor(rnd(i, 3) * NEONS.length);
  return {
    body: BODIES[Math.floor(rnd(i, 4) * BODIES.length)],
    neon: NEONS[n],
    second: NEONS[(n + 1 + Math.floor(rnd(i, 5) * 3)) % NEONS.length],
    roof: Math.floor(rnd(i, 6) * 4),
    sign: height > 0.45 && rnd(i, 7) < 0.45,
  };
}

/** Which windows are lit. Now and then one switches, slowly. */
function windowColor(l: Look, id: number, t: number): string {
  const r = rnd(id, 8);
  if (r > 0.94) return (Math.floor(t / 3 + r * 50) + id) % 2 ? l.neon : DARK_WINDOW;
  return r < 0.42 ? l.neon : r < 0.52 ? l.second : DARK_WINDOW;
}

/** One building in the skyline, seen from the front. */
function tower(
  ctx: Ctx,
  lot: Lot,
  i: number,
  x: number,
  ground: number,
  wide: number,
  high: number,
  t: number,
) {
  if (high <= 0) return;
  const l = look(i, lot.height);
  const step = l.roof === 1 && high > 14 && wide > 4 ? Math.round(high * 0.22) : 0;
  const top = ground - high;
  ctx.fillStyle = l.body;
  ctx.fillRect(x, top + step, wide, high - step);
  if (step) ctx.fillRect(x + 1, top, wide - 2, step);
  // A neon edge along the roof.
  ctx.fillStyle = l.neon;
  if (l.roof !== 3) ctx.fillRect(step ? x + 1 : x, top, step ? wide - 2 : wide, 1);
  if (l.roof === 2 && high > 10) ctx.fillRect(x + Math.floor(wide / 2), top - 4, 1, 4);

  for (let y = top + 3; y < ground - 1; y += 2) {
    for (let c = 1; c < wide - 1; c += 2) {
      if (step && y < top + step && (c < 2 || c > wide - 3)) continue;
      ctx.fillStyle = windowColor(l, i * 997 + (ground - y) * 13 + c, t);
      ctx.fillRect(x + c, y, 1, 1);
    }
  }
  if (l.sign && wide > 4) {
    ctx.fillStyle = l.second;
    ctx.fillRect(x + wide - 1, top + step + 4, 2, Math.min(14, Math.round(high * 0.35)));
  }
}

/** The camera: where a point in the avenue lands on the canvas. */
type Camera = { cx: number; horizon: number; f: number; at: number };
const EYE = 0.24;

function wall(ctx: Ctx, c: Camera, x: number, z1: number, z2: number, lo: number, hi: number) {
  const a = c.f / (z1 - c.at);
  const b = c.f / (z2 - c.at);
  const xa = c.cx + x * a;
  const xb = c.cx + x * b;
  const ya = c.horizon + (EYE - hi) * a;
  const yb = c.horizon + (EYE - lo) * a;
  // Small pieces are squares; big ones close to the camera get their slant.
  if (Math.abs(xa - xb) < 3) {
    ctx.fillRect(
      Math.round(Math.min(xa, xb)),
      Math.round(ya),
      Math.max(1, Math.round(Math.abs(xa - xb))),
      Math.max(1, Math.round(yb - ya)),
    );
    return;
  }
  ctx.beginPath();
  ctx.moveTo(xa, ya);
  ctx.lineTo(xb, c.horizon + (EYE - hi) * b);
  ctx.lineTo(xb, c.horizon + (EYE - lo) * b);
  ctx.lineTo(xa, yb);
  ctx.fill();
}

/** Closest anything is drawn. Nearer than this it's behind the viewer. */
const NEAR = 0.16;

/** One building on the avenue. `mirror` draws its reflection in the wet road. */
function block(
  ctx: Ctx,
  c: Camera,
  lot: Lot,
  i: number,
  side: -1 | 1,
  z: number,
  deep: number,
  high: number,
  t: number,
  mirror: boolean,
) {
  const far = z + deep;
  if (far - c.at <= NEAR || !lot.height) return;
  const near = Math.max(z, c.at + NEAR);
  const l = look(i, lot.height);
  const haze = clamp((z - c.at - 1.5) / 15) * 0.85;
  const up = mirror ? -1 : 1;
  const span = (x: number, z1: number, z2: number, lo: number, hi: number) =>
    wall(ctx, c, x, z1, z2, Math.min(lo * up, hi * up), Math.max(lo * up, hi * up));

  // The face looking back at the viewer.
  if (z > c.at + NEAR) {
    const s = c.f / (z - c.at);
    const inner = c.cx + side * s;
    const outer = c.cx + side * s * 2.3;
    const y = c.horizon + (EYE - high * up) * s;
    const foot = c.horizon + EYE * s;
    const left = Math.round(Math.min(inner, outer));
    const right = Math.round(Math.max(inner, outer));
    if (right > 0 && left < c.cx * 2) {
      ctx.fillStyle = fog(l.body, haze + 0.06);
      ctx.fillRect(left, Math.round(Math.min(y, foot)), right - left, Math.abs(foot - y) + 1);
      const gap = Math.max(2, s * 0.13);
      const size = Math.max(1, Math.round(gap * 0.5));
      if (!mirror || gap > 3) {
        const rows = Math.floor(Math.abs(foot - y) / gap);
        const cols = Math.floor((right - left) / gap);
        for (let r = 1; r < rows; r++) {
          for (let k = 0; k < cols; k++) {
            const wx = Math.round(left + (k + 0.4) * gap);
            if (wx < 0 || wx > c.cx * 2) continue;
            ctx.fillStyle = fog(windowColor(l, i * 769 + r * 17 + k, t), haze);
            ctx.fillRect(wx, Math.round(foot - up * r * gap), size, size);
          }
        }
      }
    }
  }

  // The face along the street.
  ctx.fillStyle = fog(l.body, haze);
  span(side, near, far, 0, high);
  ctx.fillStyle = fog(l.neon, haze);
  span(side, near, far, high - 0.03, high);
  const pixels = (high * c.f) / (z + deep / 2 - c.at);
  const rows = Math.min(Math.round(high / 0.16), Math.floor(Math.abs(pixels) / 2.5));
  for (let r = 1; r < rows; r++) {
    for (let k = 0; k < 4; k++) {
      const z1 = z + ((k + 0.25) / 4) * deep;
      const z2 = z + ((k + 0.7) / 4) * deep;
      if (z1 - c.at < NEAR) continue;
      ctx.fillStyle = fog(windowColor(l, i * 499 + r * 11 + k, t), haze);
      const lo = (r / rows) * high;
      span(side, z1, z2, lo, lo + (high / rows) * 0.5);
    }
  }
  // Shop light at street level, and a tall sign hung over the pavement.
  ctx.fillStyle = fog(l.second, haze);
  span(side, near, far, 0.05, 0.12);
  if (l.sign && z - c.at > NEAR) {
    const s = c.f / (z - c.at);
    const x = c.cx + side * s * 0.9;
    const a = c.horizon + (EYE - high * 0.8 * up) * s;
    const b = c.horizon + (EYE - high * 0.4 * up) * s;
    ctx.fillRect(
      Math.round(x - s * 0.04),
      Math.round(Math.min(a, b)),
      Math.max(1, Math.round(s * 0.08)),
      Math.max(2, Math.round(Math.abs(b - a))),
    );
  }
}

/** A lit board across the avenue. */
function board(
  ctx: Ctx,
  c: Camera,
  text: string,
  z: number,
  y: number,
  dot: number,
  color: string,
  cables: boolean,
) {
  const s = c.f / (z - c.at);
  const d = s * dot;
  const wide = signWidth(text) * d;
  const left = c.cx - wide / 2;
  const top = c.horizon + (EYE - y) * s;
  const pad = d * 2;
  if (cables) {
    ctx.fillStyle = "#120a2c";
    ctx.fillRect(c.cx - s, Math.round(top - pad), s * 2, Math.max(1, d / 2));
    ctx.fillStyle = color;
    ctx.fillRect(left - pad - d / 2, top - pad - d / 2, wide + pad * 2 + d, d * 9 + d);
    ctx.fillStyle = "#120a2c";
    ctx.fillRect(left - pad, top - pad, wide + pad * 2, d * 9);
  }
  if (d < 0.6) return;
  ctx.fillStyle = color;
  drawSign(ctx, text, left, top, d);
}

/** Glow added to what's already there. */
function glow(ctx: Ctx, x: number, y: number, r: number, color: string, strength: number) {
  if (r < 1 || strength <= 0) return;
  const [a, b, d] = rgb(color);
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${a},${b},${d},${strength})`);
  g.addColorStop(1, `rgba(${a},${b},${d},0)`);
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = "source-over";
}

/** The logo's gate, lit up. `foot` is the ground it stands on. */
function gate(ctx: Ctx, cx: number, foot: number, height: number, year: number, invite: number) {
  const u = height / 24;
  const box = (x1: number, x2: number, y1: number, y2: number, color: string) => {
    ctx.fillStyle = color;
    const left = Math.round(cx + x1 * u);
    const top = Math.round(foot - y2 * u);
    ctx.fillRect(left, top, Math.round(cx + x2 * u) - left, Math.round(foot - y1 * u) - top);
  };
  glow(ctx, cx, foot - 8 * u, 26 * u, "#ff2e88", 0.34 + 0.3 * invite);
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-13.2, -10] : [10, 13.2];
    box(a, b, 0, 20, "#efeaff");
    box(side < 0 ? a : b - 1, side < 0 ? a + 1 : b, 0, 20, "#8d7dd2");
    box(a - 0.6, b + 0.6, 0, 1.6, "#3a2c74");
  }
  box(-16, 16, 12.6, 15.4, "#ff7a2b");
  box(-16, 16, 14.8, 15.4, "#ffc79a");
  for (let i = -19; i < 19; i++) {
    const lift = Math.round((Math.abs(i + 0.5) / 19) ** 2 * 3);
    box(i, i + 1, 19 + lift, 22.6 + lift, "#3257ff");
    box(i, i + 1, 22 + lift, 22.6 + lift, "#8fefff");
  }
  // The year, on a board between the beam and the roof.
  const dot = Math.max(1, u * 0.48);
  const text = String(year);
  const wide = signWidth(text) * dot;
  const mid = foot - 17.4 * u;
  ctx.fillStyle = "#120a2c";
  ctx.fillRect(
    Math.round(cx - wide / 2 - dot * 2),
    Math.round(mid - dot * 4.5),
    Math.round(wide + dot * 4),
    Math.round(dot * 9),
  );
  ctx.fillStyle = "#ff4fa0";
  drawSign(ctx, text, Math.round(cx - wide / 2), Math.round(mid - dot * 2.5), dot);
}

function traffic(ctx: Ctx, w: number, horizon: number, t: number) {
  for (let i = 0; i < 14; i++) {
    const lane = i % 3;
    const dir = lane === 1 ? -1 : 1;
    const speed = 9 + lane * 5;
    const lap = w + 40;
    const x = (((rnd(i, 30) * lap + dir * t * speed) % lap) + lap) % lap;
    const y = Math.round(horizon * (0.52 + lane * 0.1) + rnd(i, 31) * 4);
    ctx.fillStyle = dir > 0 ? "#ff5f7e" : "#d8f6ff";
    ctx.fillRect(Math.round(x) - 20, y, 2, 1);
    ctx.globalAlpha = 0.35;
    ctx.fillRect(Math.round(x) - 20 - dir * 3, y, 3, 1);
    ctx.globalAlpha = 1;
  }
}

function rain(ctx: Ctx, w: number, h: number, t: number) {
  ctx.fillStyle = "rgba(178,205,255,0.26)";
  const drops = Math.round((w * h) / 1500);
  for (let i = 0; i < drops; i++) {
    const p = (rnd(i, 40) + t * (0.9 + rnd(i, 41) * 0.7)) % 1;
    const x = (rnd(i, 42) * w * 1.1 - p * h * 0.08 + w) % w;
    ctx.fillRect(Math.round(x), Math.round(p * (h + 6)) - 6, 1, i % 3 ? 3 : 5);
  }
}

/** Avenue length up to the last building, whatever the number of lots. */
const LENGTH = 23;
/** How far the walk goes: it stops in front of the sign at the end. */
const END = 1 + LENGTH + 0.4;

/** How far down the avenue the camera is. 1 is the line the skyline stands on. */
export function walked(inside: number): number {
  // A frame can carry a time from just before the click.
  if (inside < APPROACH) return (Math.max(0, inside) / APPROACH) ** 2.2;
  const q = clamp((inside - APPROACH) / WALK);
  // Leaves the gate at the speed it arrived, and slows to a stop at the end.
  const start = ((2.2 / APPROACH) * WALK) / (END - 1);
  return 1 + (END - 1) * (start * (q ** 3 - 2 * q ** 2 + q) + (3 * q ** 2 - 2 * q ** 3));
}

export function drawScene(ctx: Ctx, s: Scene) {
  const { w, h, city } = s;
  const t = Math.max(0, s.t);
  const place = layout(w, h, s.stage, city.lots.length);
  const inside = s.inside ?? 0;
  const at = s.inside === null ? 0 : walked(inside);
  const turn = smooth((inside - 0.3) / 2.4);
  const f0 = place.gap / 2;
  const cx = Math.round(w / 2);
  const view = Math.min(h, s.view ?? h);
  const f = lerp(f0, Math.min(Math.max(w * 0.42, view * 0.28), view * 0.76), turn);
  const horizon = Math.round(lerp(place.ground - EYE * f0, view * 0.54, turn));
  const c: Camera = { cx, horizon, f, at };
  const outside = at < 0.97;

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = SKY[0];
  ctx.fillRect(0, 0, w, h);
  const back = sky(w, h);
  // From outside the skyline stands a little below the horizon, so the sky
  // comes down to meet it.
  const base = horizon + EYE * f0 * (f / f0 / Math.max(0.05, 1 - at));
  ctx.drawImage(back, 0, Math.round(outside ? Math.min(h, base) : horizon) - h);
  if (outside) traffic(ctx, w, horizon, t);

  /* The avenue, from the far end to the near one. */
  ctx.save();
  const edge = f / Math.max(0.03, 1 - at);
  if (outside) {
    ctx.beginPath();
    ctx.rect(cx - edge, 0, edge * 2, h);
    ctx.clip();
  }
  const rows = place.half;
  const pitch = LENGTH / rows;
  const deep = pitch * 0.9;
  const height = (lot: Lot, i: number) => {
    const p = clamp((t / RISE - (i / city.lots.length) * 0.65) / 0.35);
    return lot.height * (1 - (1 - p) ** 3);
  };
  // Towers on the avenue stand taller than they look from outside.
  const tall = Math.max(2.6, (place.tall / f0) * 1.3);
  const signs = new Map(city.signs.map((sign) => [Math.floor(sign.lot / 2), sign.label]));
  const endZ = END + 2.2;

  ctx.fillStyle = "#1a0c38";
  ctx.fillRect(0, horizon, w, h - horizon);
  const avenue = (mirror: boolean) => {
    for (let r = rows - 1; r >= 0; r--) {
      const z = 1 + r * pitch;
      if (z + deep - at <= NEAR) break;
      for (const side of [-1, 1] as const) {
        const i = r * 2 + (side < 0 ? 0 : 1);
        const lot = city.lots[i];
        if (lot) block(ctx, c, lot, i, side, z, deep, height(lot, i) * tall, t, mirror);
      }
      const label = signs.get(r);
      // From outside, the near boards would stick out above the gate.
      const hung = z - at > 0.3 && z - at < 11 && (at > 0.4 || z > 3);
      if (!mirror && label && hung) {
        const color = NEONS[r % 3];
        board(ctx, c, label.split(" ")[0], z, 1.45, 0.055, color, true);
      }
    }
  };
  avenue(true);
  // Wet asphalt over the reflections.
  ctx.fillStyle = "rgba(14,7,36,0.62)";
  ctx.fillRect(0, horizon, w, h - horizon);
  glow(ctx, cx, horizon, f * 0.9, "#ff5a8a", 0.55);
  board(ctx, c, String(s.year + 1), endZ, 1.55, 0.16, "#fff3c9", false);
  const last = c.f / (endZ - at);
  glow(ctx, cx, horizon + (EYE - 1.15) * last, last * 1.7, "#ff2e88", 0.4);
  avenue(false);

  // Lane marks run toward the viewer.
  for (let k = 0; k < 40; k++) {
    const z = (Math.floor(at / 0.8) + k) * 0.8;
    const z1 = Math.max(z, at + NEAR);
    const z2 = z + 0.34;
    if (z2 - at <= NEAR || z < 0.95) continue;
    const a = c.f / (z1 - at);
    const b = c.f / (z2 - at);
    ctx.fillStyle = fog("#ffd98a", (z - at) / 14);
    const y1 = Math.round(horizon + EYE * b);
    const y2 = Math.round(horizon + EYE * a);
    const wide = Math.max(1, Math.round(a * 0.03));
    ctx.fillRect(Math.round(cx - wide / 2), y1, wide, Math.max(1, y2 - y1));
  }
  ctx.restore();

  /* The skyline, on the line the avenue starts from. */
  if (outside) {
    const k = f / f0 / (1 - at);
    const line = horizon + EYE * f0 * k;
    if (k < 14) {
      const { slot, half, gap } = place;
      const wide = slot > 4 ? slot - 1 : slot;
      ctx.save();
      ctx.translate(cx, line);
      ctx.scale(k, k);
      city.lots.forEach((lot, i) => {
        const x = i < half ? -gap / 2 - (half - i) * slot : gap / 2 + (i - half) * slot;
        const high = lot.height ? Math.max(4, Math.round(lot.height * place.tall)) : 0;
        const p = lot.height ? height(lot, i) / lot.height : 0;
        tower(ctx, lot, i, Math.round(x), 0, wide, Math.round(high * p), t);
      });
      ctx.restore();

      // Everything above the line again, upside down in the wet ground.
      const top = Math.round(line);
      for (let y = 0; y < h - top; y++) {
        const shift = Math.round(Math.sin(y * 0.9 + t * 2.2) * (0.5 + y * 0.05));
        const from = top - 1 - Math.round(y * 1.5);
        if (from < 0) break;
        const side = Math.max(0, Math.round(cx - edge));
        ctx.drawImage(ctx.canvas, 0, from, side, 1, shift, top + y, side, 1);
        const right = Math.round(cx + edge);
        if (right < w)
          ctx.drawImage(
            ctx.canvas,
            right,
            from,
            w - right,
            1,
            right + shift,
            top + y,
            w - right,
            1,
          );
      }
      const wet = ctx.createLinearGradient(0, top, 0, h);
      wet.addColorStop(0, "rgba(12,7,32,0.42)");
      wet.addColorStop(0.75, "rgba(12,7,32,0.86)");
      wet.addColorStop(1, NIGHT);
      ctx.fillStyle = wet;
      ctx.fillRect(0, top, w, h - top);

      // Month signs along the street front.
      const dot = Math.max(1, Math.round(k));
      const room = (slot * city.lots.length) / city.signs.length;
      ctx.fillStyle = "#c9bdf0";
      city.signs.forEach(({ lot, label }) => {
        const text = room < 16 ? (city.signs.length === 12 ? label[0] : "") : label.split(" ")[0];
        const x = lot < half ? -gap / 2 - (half - lot) * slot : gap / 2 + (lot - half) * slot;
        drawSign(ctx, text, Math.round(cx + x * k), top + 3 * dot, dot);
      });
    }

    // The road up to the gate, edged in light.
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#2fe6ff";
      for (let y = Math.round(line); y < h; y++) {
        const scale = (y - horizon) / EYE;
        if ((y - Math.round(line)) % 7 > 4) continue;
        ctx.globalAlpha = clamp(1 - (y - line) / (h - line + 1)) * 0.9;
        ctx.fillRect(Math.round(cx + side * scale * 0.92), y, Math.max(1, Math.round(k)), 1);
      }
      ctx.globalAlpha = 1;
    }
  }

  const GATE = 0.84;
  if (GATE - at > 0.03) {
    const scale = (f / f0) * (GATE / (GATE - at));
    const foot = horizon + (EYE * f) / (GATE - at);
    gate(ctx, cx, Math.round(foot), place.gate * scale, s.year, s.invite ?? 0);
  }
  rain(ctx, w, h, t);
}
