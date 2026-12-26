import type { City, Lot } from "./city";

/**
 * Draws the city at night in clean, sharp shapes. Sizes are CSS pixels: scale
 * the context first for dense screens.
 *
 * From outside, the year is a skyline: the first half left of the gate, the
 * second half right. Through the gate runs an avenue with the same weeks on
 * both sides, and `inside` moves the camera down it to next year. Light runs
 * from cyan in January to pink in December, so the colors mean something.
 *
 * `drawCity` is the still part, which can be kept and reused. `drawWeather`
 * is what moves every frame, and is cheap.
 */

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type Scene = {
  w: number;
  h: number;
  /** How much of the canvas, from the top, is on screen during the walk. */
  view?: number;
  /** Height at the bottom that belongs to the skyline and street. */
  stage: number;
  city: City;
  /** The year on the gate. The sign at the end of the avenue is the next one. */
  year: number;
  /** What the gate says, when it isn't the year. */
  sign?: string;
  /** Seconds since the scene opened. */
  t: number;
  /** Seconds since the person walked in, or null while outside. */
  inside: number | null;
  /** Raises the street by this much, to keep the bottom clear. */
  lift?: number;
  /** 0 to 1, how brightly the gate glows. */
  invite?: number;
  /** How far each building is lit, 0 to 1. Above 1 is a flash. All lit without it. */
  light?: (lot: number) => number;
  /** The countdown's walk: where the camera is, and a gate for every second. */
  march?: { at: number; gates: { z: number; label: string }[] };
  /** Font family for the signs. */
  family: string;
};

/** Seconds for the city to rise, to reach the gate, and to walk the avenue. */
export const RISE = 0.9;
export const APPROACH = 1.1;
export const WALK = 5.6;

const NIGHT = "#07070f";
/** Neon that is switched off. */
const DARK = "#22243f";
const HAZE = "#2b1240";
const CYAN = "#35dcff";
const VIOLET = "#8a7cff";
const PINK = "#ff4a9b";
const AMBER = "#ffb45c";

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
/** Blends two hex colors, in 24 steps so the results can be kept. */
function mix(a: string, b: string, amount: number): string {
  const step = Math.round(clamp(amount) * 24);
  const key = a + b + step;
  let out = mixes.get(key);
  if (!out) {
    const to = rgb(b);
    out =
      "#" +
      rgb(a)
        .map((n, i) =>
          Math.round(lerp(n, to[i], step / 24))
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    mixes.set(key, out);
  }
  return out;
}
/** The neon of a moment in the year, 0 to 1: cyan in January, pink in December. */
export const lightOf = (p: number) =>
  p < 0.5 ? mix(CYAN, VIOLET, p * 2) : mix(VIOLET, PINK, p * 2 - 1);
const alpha = (hex: string, a: number) => `rgba(${rgb(hex).join(",")},${a})`;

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
  const gate = Math.min(stage * 0.54, w * 0.22);
  const gap = Math.round(gate * 1.3);
  const slot = Math.min(36, (w * 0.49 - gap / 2) / half);
  return {
    ground: Math.round(h - stage * 0.25),
    gate,
    gap,
    slot,
    half,
    tall: Math.min(stage * 0.66, slot * half * 0.62),
  };
}

/** Left edge of a building, measured from the middle of the gate. */
export const lotX = ({ half, gap, slot }: Layout, i: number) =>
  i < half ? -gap / 2 - (half - i) * slot : gap / 2 + (i - half) * slot;
const lotWide = (slot: number) => slot - (slot > 14 ? 4 : slot > 7 ? 2 : 1);

/** The building at, or nearest to, a point along the street. */
export function lotAt({ half, gap, slot }: Layout, w: number, x: number, count: number): number {
  const d = x - w / 2;
  return d < 0
    ? Math.min(half - 1, Math.max(0, half - Math.ceil((-gap / 2 - d) / slot)))
    : Math.min(count - 1, Math.max(half, half + Math.floor((d - gap / 2) / slot)));
}

/** Light added to what's already there. */
function glow(ctx: Ctx, x: number, y: number, r: number, color: string, strength: number) {
  if (r < 1 || strength <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(color, strength));
  g.addColorStop(0.4, alpha(color, strength * 0.35));
  g.addColorStop(1, alpha(color, 0));
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = "source-over";
}

/** Strokes the current path as a glass tube: soft light, color, bright core. */
function tube(stroke: () => void, ctx: Ctx, width: number, color: string) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const [size, style] of [
    [7, alpha(color, 0.07)],
    [4, alpha(color, 0.14)],
    [1.8, color],
    [0.7, mix(color, "#ffffff", 0.85)],
  ] as const) {
    ctx.lineWidth = width * size;
    ctx.strokeStyle = style;
    stroke();
  }
}

function sky(ctx: Ctx, w: number, base: number) {
  const g = ctx.createLinearGradient(0, 0, 0, base);
  g.addColorStop(0, NIGHT);
  g.addColorStop(0.5, "#0c0c1d");
  g.addColorStop(0.8, "#1c1236");
  g.addColorStop(1, "#4a1a52");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, base);
  // Two rows of far towers, as plain shapes in the haze.
  for (const [salt, tall, color] of [
    [1, 0.3, "#1d1437"],
    [2, 0.19, "#170f2c"],
  ] as const) {
    ctx.fillStyle = color;
    let x = -10;
    for (let i = 0; x < w; i++) {
      const wide = 34 + rnd(i, salt) * 60;
      const high = base * tall * (0.3 + 0.7 * rnd(i, salt + 10));
      ctx.fillRect(x, base - high, wide, high + 1);
      x += wide + rnd(i, salt + 20) * 40;
    }
  }
}

type Look = { body: string; neon: string; style: number; bright: boolean; mast: boolean };

/** How a building looks. Its light depends on where in the year it stands. */
function look(i: number, count: number, height: number): Look {
  const p = i / Math.max(1, count - 1);
  return {
    body: mix("#0d0e20", "#191838", rnd(i, 4)),
    neon: lightOf(p),
    style: Math.floor(rnd(i, 3) * 3),
    bright: rnd(i, 5) < 0.4,
    mast: height > 0.6 && rnd(i, 6) < 0.35,
  };
}

/** Floors light up two or three together, the way offices do. */
const floorLit = (i: number, floor: number) => rnd(i * 31 + Math.floor(floor / 2.6), 8) < 0.5;

/** One building in the skyline, standing on y = 0. */
function tower(ctx: Ctx, l: Look, i: number, x: number, wide: number, high: number) {
  if (high <= 0) return;
  ctx.fillStyle = l.body;
  ctx.fillRect(x, -high, wide, high);
  ctx.fillStyle = l.neon;
  ctx.globalAlpha = l.bright ? 1 : 0.6;
  ctx.fillRect(x, -high, wide, l.bright ? 2 : 1);
  if (l.mast) ctx.fillRect(x + wide / 2 - 0.5, -high - wide * 0.6, 1, wide * 0.6);

  const inset = Math.max(1, wide * 0.18);
  const inner = wide - inset * 2;
  const floors = Math.floor((high - 12) / 8);
  ctx.globalAlpha = l.bright ? 1 : 0.72;
  ctx.beginPath();
  if (l.style === 1 && inner > 8) {
    // Light strips up the front.
    for (let k = 0; k < 3; k++) {
      const down = (high - 14) * (0.45 + 0.55 * rnd(i, 50 + k));
      ctx.rect(x + inset + ((inner - 1.5) * k) / 2, -high + 8, 1.5, Math.max(0, down));
    }
  } else if (l.style === 2 && inner > 8) {
    const cols = Math.max(2, Math.round(inner / 7));
    const step = inner / cols;
    for (let r = 0; r < floors; r++) {
      if (!floorLit(i, r)) continue;
      for (let k = 0; k < cols; k++)
        ctx.rect(x + inset + (k + 0.15) * step, r * 8 - high + 8, step * 0.7, 3);
    }
  } else {
    for (let r = 0; r < floors; r++) {
      if (floorLit(i, r)) ctx.rect(x + inset, r * 8 - high + 8, inner, 1.5);
    }
  }
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** The camera: where a point in the avenue lands on the canvas. */
type Camera = { cx: number; horizon: number; f: number; at: number };
const EYE = 0.24;
/** Closest anything is drawn. Nearer than this it's behind the viewer. */
const NEAR = 0.16;

/** Adds a piece of a wall along the street to the current path. */
function quad(ctx: Ctx, c: Camera, x: number, z1: number, z2: number, lo: number, hi: number) {
  const a = c.f / (z1 - c.at);
  const b = c.f / (z2 - c.at);
  ctx.moveTo(c.cx + x * a, c.horizon + (EYE - hi) * a);
  ctx.lineTo(c.cx + x * b, c.horizon + (EYE - hi) * b);
  ctx.lineTo(c.cx + x * b, c.horizon + (EYE - lo) * b);
  ctx.lineTo(c.cx + x * a, c.horizon + (EYE - lo) * a);
  ctx.closePath();
}

/** One building on the avenue. `up` is -1 for its reflection in the road. */
function block(
  ctx: Ctx,
  c: Camera,
  l: Look,
  i: number,
  side: number,
  z: number,
  deep: number,
  high: number,
  up: 1 | -1,
) {
  const far = z + deep;
  if (far - c.at <= NEAR || high <= 0) return;
  const near = Math.max(z, c.at + NEAR);
  const away = z - c.at;
  const haze = clamp((away - 1) / 13) * 0.92;
  const body = mix(l.body, HAZE, haze);
  const neon = mix(l.neon, HAZE, haze);
  const floors = Math.round(high / 0.2);
  const face = (z1: number, z2: number, lo: number, hi: number) =>
    quad(ctx, c, side, z1, z2, lo * up, hi * up);

  // The front, facing the viewer.
  if (away > NEAR) {
    const s = c.f / away;
    const left = side < 0 ? c.cx - s * 2.3 : c.cx + s;
    const right = left + s * 1.3;
    if (right > 0 && left < c.cx * 2) {
      const foot = c.horizon + EYE * s;
      const step = 0.2 * s * up;
      ctx.fillStyle = mix(body, "#000000", 0.25);
      ctx.fillRect(left, foot, right - left, -high * s * up);
      if (Math.abs(step) > 5) {
        ctx.fillStyle = neon;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        for (let r = 1; r < floors; r++) {
          if (floorLit(i + 7, r)) ctx.rect(left + s * 0.12, foot - r * step, s * 1.06, s * 0.03);
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  // The face along the street.
  ctx.fillStyle = body;
  ctx.beginPath();
  face(near, far, 0, high);
  ctx.fill();

  ctx.fillStyle = neon;
  ctx.beginPath();
  face(near, far, high - 0.025, high);
  ctx.fill();
  // Far away the details would only be noise.
  if ((0.2 * c.f) / Math.max(NEAR, away) > 3.5) {
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    if (l.style === 1) {
      for (let k = 0; k < 3; k++) {
        const z1 = z + deep * (0.2 + k * 0.28);
        if (z1 - c.at > NEAR) face(z1, z1 + deep * 0.05, 0.3, high * (0.55 + 0.4 * rnd(i, 50 + k)));
      }
    } else {
      const cols = l.style === 2 ? 3 : 1;
      for (let r = 2; r < floors; r++) {
        if (!floorLit(i, r)) continue;
        for (let k = 0; k < cols; k++) {
          const z1 = Math.max(near, z + deep * ((k + 0.12) / cols));
          const z2 = z + deep * ((k + 0.88) / cols);
          if (z2 > z1) face(z1, z2, r * 0.2, r * 0.2 + (cols > 1 ? 0.09 : 0.04));
        }
      }
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Shop light along the pavement.
  ctx.fillStyle = mix(neon, "#ffffff", 0.25 * (1 - haze));
  ctx.beginPath();
  face(near, far, 0.07, 0.11);
  ctx.fill();
}

/** A lit month sign hung over the avenue. */
function board(ctx: Ctx, c: Camera, text: string, z: number, color: string, family: string) {
  const s = c.f / (z - c.at);
  const y = c.horizon + (EYE - 1.3) * s;
  const [wide, high] = [s * 0.74, s * 0.32];
  // Fades in from the haze, so far signs don't pile up.
  ctx.globalAlpha = clamp((6.4 - (z - c.at)) / 1.6);
  ctx.fillStyle = "#05050c";
  ctx.fillRect(c.cx - wide / 2, y - high / 2, wide, high);
  ctx.fillRect(c.cx - s, y - high / 2, s * 2, Math.max(1, s * 0.008));
  tube(() => ctx.strokeRect(c.cx - wide / 2, y - high / 2, wide, high), ctx, s * 0.007, color);
  ctx.font = `600 ${s * 0.22}px ${family}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = mix(color, "#ffffff", 0.7);
  ctx.fillText(text, c.cx, y + s * 0.012);
  ctx.globalAlpha = 1;
}

/** The logo's gate, lit up. `foot` is the ground it stands on. */
function gate(
  ctx: Ctx,
  cx: number,
  foot: number,
  height: number,
  sign: string,
  family: string,
  light = 0.4,
) {
  const u = height / 25;
  glow(ctx, cx, foot - 8 * u, 24 * u, PINK, light);
  ctx.save();
  ctx.translate(cx, foot);
  ctx.scale(u, -u);
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#f1f2ff";
    ctx.fillRect(side * 11.4 - 1.4, 0, 2.8, 20.5);
    // The far side of each post is in shade, and the near side catches pink.
    ctx.fillStyle = "#8f92c9";
    ctx.fillRect(side > 0 ? 11.8 : -12.8, 0, 1, 20.5);
    ctx.fillStyle = "#ff9ac8";
    ctx.fillRect(side > 0 ? 10 : -10.3, 0, 0.3, 12.5);
    ctx.fillStyle = "#23244a";
    ctx.fillRect(side * 11.4 - 1.9, 0, 3.8, 1.3);
  }
  ctx.fillStyle = "#ff7426";
  ctx.fillRect(-15.6, 12.4, 31.2, 2.4);
  ctx.fillStyle = "#ffb585";
  ctx.fillRect(-15.6, 14.5, 31.2, 0.3);

  const roof = (ends: number, middle: number, wide: number) => {
    ctx.moveTo(-wide, ends);
    ctx.quadraticCurveTo(0, middle, wide, ends);
  };
  ctx.beginPath();
  roof(25.4, 20.2, 19.6);
  ctx.lineTo(18, 21.6);
  ctx.quadraticCurveTo(0, 17.4, -18, 21.6);
  ctx.closePath();
  ctx.fillStyle = "#3558ff";
  ctx.fill();
  ctx.beginPath();
  roof(25.3, 20.1, 19.4);
  tube(() => ctx.stroke(), ctx, 0.16, CYAN);
  ctx.restore();

  ctx.fillStyle = "#05050c";
  ctx.fillRect(cx - 5 * u, foot - 18.7 * u, 10 * u, 4 * u);
  ctx.font = `700 ${3.3 * u}px ${family}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd9ea";
  ctx.fillText(sign, cx, foot - 16.55 * u, 9 * u);
}

/** Avenue length up to the last building, whatever the number of lots. */
export const LENGTH = 24;
/** Open street before the countdown's first building, so each month is seen coming. */
export const LEAD = 2.4;
/** Where the end of the street is during the countdown, from the top. */
export const MARCH_HORIZON = 0.62;
/** How far away the gate stands. */
const GATE = 0.84;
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

export function drawCity(ctx: Ctx, s: Scene) {
  const { w, h, city, family } = s;
  const t = Math.max(0, s.t);
  const count = city.lots.length;
  const place = layout(w, h - (s.lift ?? 0), s.stage, count);
  const inside = s.inside ?? 0;
  const at = s.march?.at ?? (s.inside === null ? 0 : walked(inside));
  const turn = smooth((inside - 0.2) / 1.5);
  const f0 = place.gap / 2;
  const cx = w / 2;
  const view = Math.min(h, s.view ?? h);
  // The countdown looks up more, and wider, to leave sky for the numbers.
  const widest = view * (s.march ? 0.42 : 0.76);
  const f = lerp(f0, Math.min(Math.max(w * 0.42, view * 0.28), widest), turn);
  const horizon = lerp(place.ground - EYE * f0, view * (s.march ? MARCH_HORIZON : 0.54), turn);
  const c: Camera = { cx, horizon, f, at };
  const outside = at < 0.97;
  const zoom = f / f0 / Math.max(0.03, 1 - at);
  /** Where the skyline meets the street. */
  const line = horizon + EYE * f0 * zoom;

  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, w, h);
  sky(ctx, w, outside ? Math.min(h, line) : horizon);

  const looks = city.lots.map((lot, i) => {
    const l = look(i, count, lot.height);
    const on = s.light?.(i) ?? 1;
    if (on > 1) l.neon = mix(l.neon, "#ffffff", on - 1);
    else if (on < 1) l.neon = mix(DARK, l.neon, on);
    return l;
  });
  const height = (lot: Lot, i: number) => {
    const p = clamp((t / RISE - (i / count) * 0.55) / 0.45);
    return lot.height * (1 - (1 - p) ** 3);
  };

  /* The avenue, from the far end to the near one. */
  ctx.save();
  const edge = f0 * zoom;
  if (outside) {
    // Seen through the gate, not above it. The view opens up on the way in.
    const roof = horizon + (EYE * f) / GATE - place.gate * (f / f0) * 0.84;
    const top = Math.max(0, roof * (1 - at / 0.3));
    ctx.beginPath();
    ctx.rect(cx - edge, top, edge * 2, h);
    ctx.clip();
  }
  const rows = place.half;
  const pitch = LENGTH / rows;
  const deep = pitch * 0.92;
  // Towers on the avenue stand taller than they look from outside.
  // The countdown needs more sky, for the fireworks.
  const tall = s.march ? 1.9 : Math.max(2.4, (place.tall / f0) * 1.2);
  const first = 1 + (s.march ? LEAD : 0);
  const avenue = (up: 1 | -1, until: number) => {
    for (let r = rows - 1; r >= 0; r--) {
      const z = first + r * pitch;
      if (z + deep - at <= NEAR) break;
      if (z - at > until) continue;
      for (const side of [-1, 1]) {
        const i = r * 2 + (side < 0 ? 0 : 1);
        const lot = city.lots[i];
        if (lot) block(ctx, c, looks[i], i, side, z, deep, height(lot, i) * tall, up);
      }
    }
  };
  ctx.fillStyle = "#0a0a16";
  ctx.fillRect(0, horizon, w, h - horizon);
  if (!outside) avenue(-1, 7);
  // Wet asphalt over the reflections, clearer near the horizon.
  const road = ctx.createLinearGradient(0, horizon, 0, h);
  road.addColorStop(0, "rgba(20,10,34,0.62)");
  road.addColorStop(1, "rgba(7,7,15,0.94)");
  ctx.fillStyle = road;
  ctx.fillRect(0, horizon, w, h - horizon);

  glow(ctx, cx, horizon, f * 0.75, PINK, 0.6);
  const last = c.f / (END + 2.2 - at);
  // The countdown has its own last gate.
  if (last > 14 && !s.march) {
    ctx.font = `700 ${last * 1.02}px ${family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const y = horizon + (EYE - 0.62) * last;
    glow(ctx, cx, y - last * 0.35, last * 1.7, PINK, 0.3);
    tube(() => ctx.strokeText(String(s.year + 1), cx, y), ctx, last * 0.016, PINK);
  }
  avenue(1, Infinity);

  const signs = s.march ? [] : [...city.signs].reverse();
  for (const { lot, label } of signs) {
    const z = 1 + Math.floor(lot / 2) * pitch;
    const away = z - at;
    // From outside, near signs would stick out above the gate.
    if (away > 0.3 && away < 6.4 && !outside) {
      board(ctx, c, label.split(" ")[0], z, looks[lot].neon, family);
    }
  }

  // Lane marks run toward the viewer.
  for (let k = 40; k >= 0; k--) {
    const z = (Math.floor(at / 0.8) + k) * 0.8;
    const z1 = Math.max(z, at + NEAR);
    const z2 = z + 0.3;
    if (z2 <= z1 || z < 0.95) continue;
    const a = c.f / (z1 - at);
    const b = c.f / (z2 - at);
    ctx.fillStyle = mix(AMBER, HAZE, (z - at) / 10);
    ctx.beginPath();
    ctx.moveTo(cx - a * 0.014, horizon + EYE * a);
    ctx.lineTo(cx - b * 0.014, horizon + EYE * b);
    ctx.lineTo(cx + b * 0.014, horizon + EYE * b);
    ctx.lineTo(cx + a * 0.014, horizon + EYE * a);
    ctx.fill();
  }

  for (const g of [...(s.march?.gates ?? [])].reverse()) {
    const away = g.z - at;
    // Fades as it passes overhead, where it would cross the numbers.
    const shown = Math.min(clamp((11 - away) / 5), clamp((away - 1.35) / 0.55));
    if (shown <= 0) continue;
    // Same size as the gate outside: from one side of the street to the other.
    const size = (place.gate / f0) * GATE * (c.f / away);
    ctx.globalAlpha = shown;
    gate(ctx, cx, horizon + (EYE * c.f) / away, size, g.label, family, 0.12);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  /* The skyline, on the line the avenue starts from. */
  if (outside) {
    const { slot, gap } = place;
    const wide = lotWide(slot);
    // Ground haze behind the towers, so their shapes stand out.
    const mist = ctx.createLinearGradient(0, line - place.tall * zoom, 0, line);
    mist.addColorStop(0, alpha(PINK, 0));
    mist.addColorStop(1, alpha(PINK, 0.16));
    ctx.fillStyle = mist;
    ctx.fillRect(0, line - place.tall * zoom, cx - edge, place.tall * zoom);
    ctx.fillRect(cx + edge, line - place.tall * zoom, w, place.tall * zoom);

    ctx.save();
    ctx.translate(cx, line);
    ctx.scale(zoom, zoom);
    ctx.fillStyle = "#08080f";
    ctx.fillRect(-w, 0, w - gap / 2, h);
    ctx.fillRect(gap / 2, 0, w, h);
    city.lots.forEach((lot, i) => {
      const x = lotX(place, i);
      if (Math.abs(x) * zoom > cx + slot * zoom) return;
      const high = height(lot, i) * place.tall;
      tower(ctx, looks[i], i, x, wide, high);
      // Its light, smeared down the wet street.
      const long = high * 0.6;
      const smear = ctx.createLinearGradient(0, 0, 0, Math.max(1, long));
      smear.addColorStop(0, alpha(looks[i].neon, looks[i].bright ? 0.34 : 0.15));
      smear.addColorStop(1, alpha(looks[i].neon, 0));
      ctx.fillStyle = smear;
      ctx.fillRect(x, 0, wide, long);
    });
    ctx.restore();

    const wet = ctx.createLinearGradient(0, line, 0, h - (s.lift ?? 0));
    wet.addColorStop(0, "rgba(7,7,15,0.15)");
    wet.addColorStop(0.7, "rgba(7,7,15,0.92)");
    wet.addColorStop(1, NIGHT);
    ctx.fillStyle = wet;
    ctx.fillRect(0, line, w, h - line);

    // Month signs along the street front.
    const room = (slot * count) / city.signs.length;
    const size = room > 40 ? 13 : 9;
    ctx.font = `600 ${size * zoom}px ${family}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    for (const { lot, label } of city.signs) {
      const text = label.split(" ")[0];
      ctx.fillStyle = mix(looks[lot].neon, "#ffffff", 0.45);
      ctx.fillText(room < 19 ? text[0] : text, cx + lotX(place, lot) * zoom, line + 9 * zoom);
    }

    // The road up to the gate, edged in light.
    for (const side of [-1, 1]) {
      const g = ctx.createLinearGradient(0, line, 0, h);
      g.addColorStop(0, CYAN);
      g.addColorStop(1, alpha(CYAN, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.5 * Math.min(4, zoom);
      ctx.beginPath();
      ctx.moveTo(cx + side * edge * 0.92, line);
      ctx.lineTo(cx + ((side * (h - horizon)) / EYE) * 0.92, h);
      ctx.stroke();
    }
  }

  if (GATE - at > 0.03) {
    const scale = (f / f0) * (GATE / (GATE - at));
    gate(
      ctx,
      cx,
      horizon + (EYE * f) / (GATE - at),
      place.gate * scale,
      s.sign ?? String(s.year),
      family,
    );
  }
}

/**
 * Picks buildings out of the skyline: the city dims and these light up, with
 * a beam into the sky. `amount` is 0 to 1. Draw it over `drawCity`.
 */
export function drawPick(ctx: Ctx, s: Scene, picks: number[], amount: number) {
  if (!picks.length || amount <= 0) return;
  ctx.fillStyle = `rgba(7,7,15,${0.55 * amount})`;
  ctx.fillRect(0, 0, s.w, s.h);
  const place = layout(s.w, s.h, s.stage, s.city.lots.length);
  ctx.save();
  ctx.translate(s.w / 2, place.ground);
  for (const i of picks) spotlight(ctx, s.city, place, i, amount, picks.length);
  ctx.restore();
}

/** `of` is how many are lit, so a row of them shares one glow instead of adding up. */
function spotlight(ctx: Ctx, city: City, place: Layout, i: number, amount: number, of: number) {
  const lot = city.lots[i];
  if (!lot) return;
  const wide = Math.max(2, lotWide(place.slot));
  const high = Math.max(3, lot.height * place.tall);
  const lit = { ...look(i, city.lots.length, lot.height), bright: true };
  const x = lotX(place, i);
  // Ends below the words in the sky.
  const beam = Math.max(24, place.tall * 1.15 - high);
  ctx.globalAlpha = amount;
  const up = ctx.createLinearGradient(0, -high, 0, -high - beam);
  up.addColorStop(0, alpha(lit.neon, 0.55));
  up.addColorStop(1, alpha(lit.neon, 0));
  ctx.fillStyle = up;
  ctx.fillRect(x, -high - beam, wide, beam);
  const down = ctx.createLinearGradient(0, 0, 0, high * 0.8);
  down.addColorStop(0, alpha(lit.neon, 0.4));
  down.addColorStop(1, alpha(lit.neon, 0));
  ctx.fillStyle = down;
  ctx.fillRect(x, 0, wide, high * 0.8);
  glow(ctx, x + wide / 2, -high, 46, lit.neon, (0.5 * amount) / of);
  ctx.globalAlpha = 1;
  if (amount > 0.4) tower(ctx, lit, i, x, wide, high);
}

export function drawWeather(ctx: Ctx, s: Scene) {
  const { w, h } = s;
  const t = Math.max(0, s.t);
  if (s.inside === null) {
    const { ground, gate: high } = layout(w, h - (s.lift ?? 0), s.stage, s.city.lots.length);
    glow(ctx, w / 2, ground - high * 0.35, high * 1.1, PINK, 0.4 * (s.invite ?? 0));
    // A little air traffic, above the roofs.
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 ? -1 : 1;
      const lap = w + 200;
      const x = ((((rnd(i, 30) * lap + dir * t * (70 + i * 14)) % lap) + lap) % lap) - 100;
      const y = ground - s.stage * (0.72 + 0.03 * i);
      const color = dir > 0 ? PINK : "#d5f5ff";
      const trail = ctx.createLinearGradient(x, 0, x - dir * 46, 0);
      trail.addColorStop(0, alpha(color, 0.8));
      trail.addColorStop(1, alpha(color, 0));
      ctx.fillStyle = trail;
      ctx.fillRect(Math.min(x, x - dir * 46), y, 46, 1.5);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x - 1.5, y - 0.25, 3, 2);
    }
  }
  // Fine, fast rain: one path for all of it.
  ctx.strokeStyle = "rgba(190,215,255,0.15)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  const drops = Math.round((w * h) / 11000);
  for (let i = 0; i < drops; i++) {
    const p = (rnd(i, 40) + t * (1.3 + rnd(i, 41) * 0.8)) % 1;
    const long = 14 + rnd(i, 43) * 16;
    const y = p * (h + long * 2) - long;
    const x = rnd(i, 42) * (w + 120) - p * h * 0.09;
    ctx.moveTo(x, y);
    ctx.lineTo(x - long * 0.09, y + long);
  }
  ctx.stroke();
}
