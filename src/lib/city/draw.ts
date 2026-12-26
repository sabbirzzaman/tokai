import type { City, Lot } from "./city";

/**
 * Draws the city in square pixels: sunset, hills, clouds, one building per
 * week, a grid floor, and the logo's gate on the road into town. Same inputs,
 * same picture, so pages and images can share it. The sky itself is left
 * transparent, so the page's own background shows through.
 */

export type Scene = {
  /** Canvas size in device pixels, and how many of those make one CSS pixel. */
  w: number;
  h: number;
  scale: number;
  city: City;
  /** CSS pixels at the bottom that belong to the skyline and the floor. */
  stage: number;
  /** Seconds since the scene opened. Drives the rise, the clouds and the beacon. */
  t: number;
  /** Font family for the month signs. */
  family: string;
};

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Seconds for the whole city to rise. */
export const RISE = 1.8;

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

/** Repeatable pseudo-random number from 0 to 1. */
function rnd(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const WALLS = [
  { front: "#6f8df5", side: "#5673e0", window: "#dbe5ff" },
  { front: "#8f83f2", side: "#7568dc", window: "#e6e1ff" },
  { front: "#a97bee", side: "#8f60d8", window: "#f0e2ff" },
  { front: "#5b6fd6", side: "#475abf", window: "#cfd9ff" },
  { front: "#d489dc", side: "#ba6dc6", window: "#ffe6fb" },
];
const LIT = "#ffe08a";

const CLOUD = [
  "......####......",
  "....########....",
  "..############..",
  "################",
  "################",
];
/** x and y as shares of the sky, size, and drift in CSS pixels a second. */
const CLOUDS = [
  [0.06, 0.3, 1, 3],
  [0.2, 0.62, 0.7, 5],
  [0.44, 0.1, 0.75, 4],
  [0.7, 0.46, 0.8, 5],
  [0.82, 0.2, 1.1, 3],
  [0.95, 0.66, 0.7, 4],
] as const;

function sun(ctx: Ctx, cx: number, horizon: number, r: number, px: number) {
  const glow = ctx.createRadialGradient(cx, horizon, r * 0.6, cx, horizon, r * 1.75);
  glow.addColorStop(0, "rgba(249,168,212,0.55)");
  glow.addColorStop(1, "rgba(249,168,212,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - r * 1.75, horizon - r * 1.75, r * 3.5, r * 1.75);

  const disc = ctx.createLinearGradient(0, horizon - r, 0, horizon);
  disc.addColorStop(0, "#fde68a");
  disc.addColorStop(0.5, "#fdba8c");
  disc.addColorStop(1, "#f9a8d4");
  ctx.fillStyle = disc;
  ctx.globalAlpha = 0.85;
  for (let y = 0; y < r; y += px) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r - (y + px) ** 2)) / px) * px;
    if (half) ctx.fillRect(cx - half, horizon - y - px, half * 2, px);
  }
  ctx.globalAlpha = 1;
}

function hills(ctx: Ctx, w: number, horizon: number, height: number, px: number) {
  for (const [salt, tall, color] of [
    [0, 1, "#d3e4fb"],
    [40, 0.6, "#c3d6f8"],
  ] as const) {
    ctx.fillStyle = color;
    for (let x = 0; x < w; x += px) {
      const p = x / w;
      // Tall at the edges, gone in the middle, so the sun stays clear.
      const edge = clamp((Math.abs(p - 0.5) - 0.14) / 0.36) ** 0.8;
      const wave = 0.62 + 0.24 * Math.sin(p * 17 + salt) + 0.14 * Math.sin(p * 43 + salt * 2);
      const y = Math.round((height * tall * edge * wave) / px) * px;
      if (y) ctx.fillRect(x, horizon - y, px, y);
    }
  }
}

function clouds(ctx: Ctx, s: Scene, horizon: number, px: number) {
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  for (const [x, y, size, speed] of CLOUDS) {
    const p = Math.max(1, Math.round(px * size));
    const wide = CLOUD[0].length * p;
    const lap = s.w + wide * 2;
    const at = (x * s.w + s.t * speed * s.scale + wide) % lap;
    const left = Math.round((at - wide) / px) * px;
    const top = Math.round((y * horizon * 0.72) / px) * px;
    CLOUD.forEach((row, i) => {
      const first = row.indexOf("#");
      ctx.fillRect(left + first * p, top + i * p, (row.lastIndexOf("#") - first + 1) * p, p);
    });
  }
}

function floor(ctx: Ctx, w: number, h: number, horizon: number, scale: number) {
  const depth = h - horizon;
  const ground = ctx.createLinearGradient(0, horizon, 0, h);
  ground.addColorStop(0, "#e4dcfb");
  ground.addColorStop(1, "rgba(245,239,255,0)");
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, w, depth);

  const lines = ctx.createLinearGradient(0, horizon, 0, h);
  lines.addColorStop(0, "rgba(147,51,234,0.12)");
  lines.addColorStop(0.5, "rgba(147,51,234,0.3)");
  lines.addColorStop(1, "rgba(147,51,234,0)");
  ctx.strokeStyle = lines;
  ctx.lineWidth = 1.5 * scale;
  ctx.beginPath();
  const near = Math.max(110 * scale, w * 0.11);
  for (let i = -30; i <= 30; i++) {
    // Offset by half, so the middle pair makes a road up to the gate.
    const lane = i + 0.5;
    ctx.moveTo(w / 2 + lane * near * 0.2, horizon);
    ctx.lineTo(w / 2 + lane * near * 1.5, h);
  }
  for (let k = 1; k <= 8; k++) {
    const y = horizon + depth * (k / 8) ** 1.9;
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
}

/** One building. `u` is the pixel it's drawn with, `cols` its width in those. */
function building(
  ctx: Ctx,
  lot: Lot,
  i: number,
  box: { x: number; ground: number; u: number; cols: number; max: number; rise: number },
  tallest: boolean,
  beacon: boolean,
) {
  const { x, ground, u, cols, max, rise } = box;
  const rect = (cx: number, cy: number, cw: number, ch: number) =>
    ctx.fillRect(x + cx * u, ground - (cy + ch) * u, cw * u, ch * u);

  if (!lot.height) {
    // A quiet week is a park.
    if (rnd(i, 1) < 0.35) return;
    const tx = 1 + Math.floor(rnd(i, 2) * (cols - 3));
    ctx.fillStyle = "#8a7bb8";
    rect(tx + 1, 0, 1, 1);
    ctx.fillStyle = "#7cc8a4";
    rect(tx, 1, 3, 2);
    rect(tx + 1, 3, 1, 1);
    return;
  }

  const full = Math.max(4, Math.round((lot.height * max) / u));
  const rows = Math.round(full * rise);
  if (rows <= 0) return;
  const wall = WALLS[Math.floor(rnd(i, 3) * WALLS.length)];
  const roof = Math.floor(rnd(i, 4) * 4);
  // Some towers narrow near the top.
  const step = roof === 1 && rows > 12 ? Math.round(rows * 0.24) : 0;

  ctx.fillStyle = wall.front;
  rect(0, 0, cols, rows - step);
  if (step) rect(1, rows - step, cols - 2, step);
  ctx.fillStyle = wall.side;
  rect(cols - 1, 0, 1, rows - step);
  if (step) rect(cols - 2, rows - step, 1, step);

  const rowGap = rnd(i, 5) < 0.3 ? 3 : 2;
  for (let r = 1; r < rows - 1; r += rowGap) {
    const narrow = r >= rows - step - 1 && step > 0;
    for (let c = 1; c < cols - 1; c += 2) {
      if (narrow && (c === 1 || c >= cols - 2)) continue;
      ctx.fillStyle = rnd(i * 97 + r * 7 + c, 6) < 0.45 ? LIT : wall.window;
      rect(c, r, 1, 1);
    }
  }

  if (rise < 1) return;
  ctx.fillStyle = wall.side;
  const mid = Math.floor(cols / 2);
  if (tallest || (roof === 1 && rows > 12)) {
    rect(mid, rows, 1, 4);
    if (tallest) {
      ctx.fillStyle = beacon ? "#ff3d77" : "#ffb3c8";
      rect(mid, rows + 4, 1, 1);
    }
  } else if (roof === 2) rect(1, rows, cols - 2, 1);
  else if (roof === 3 && rows > 7) {
    rect(1, rows, 2, 2);
  }
}

/** The logo's gate on the road, with its curved roof cut into square pixels. */
function gate(ctx: Ctx, cx: number, foot: number, height: number) {
  // The logo is drawn in a 64-wide box, where the gate stands from y 11 to 59.
  // Two of its units make one pixel here.
  const u = Math.max(1, Math.round(height / 24));
  const left = cx - 16 * u;
  const y = (n: number) => Math.round(foot - (59 - n) * (u / 2));
  ctx.fillStyle = "rgba(60,30,120,0.16)";
  ctx.fillRect(left + 2 * u, foot - u, 28 * u, 2 * u);
  ctx.fillStyle = "#121212";
  ctx.fillRect(left + 8 * u, y(19), 4 * u, foot - y(19));
  ctx.fillRect(left + 20 * u, y(19), 4 * u, foot - y(19));
  ctx.fillStyle = "#F26A1B";
  ctx.fillRect(left + 5 * u, y(29), 22 * u, 3 * u);
  ctx.fillStyle = "#2B50E8";
  for (let i = 1; i < 31; i++) {
    const p = Math.abs(i + 0.5 - 16) / 14.5;
    const sag = Math.round((1 - p * p) * 3);
    ctx.fillRect(left + i * u, y(11) + Math.round((sag * u) / 2 / u) * u, u, 4 * u);
  }
}

/**
 * Picks the building width that fills the most of the street without running
 * off it. Three pixels wide leaves room for one window, so that's only used
 * when finer buildings would leave the street half empty.
 */
export function fit(street: number, count: number): { u: number; cols: number } {
  const each = street / count;
  const options = [7, 5, 3].map((cols) => {
    const u = Math.floor(each / (cols + 1));
    return { u, cols, slot: u * (cols + 1) };
  });
  const fine = options.slice(0, 2).sort((a, b) => b.slot - a.slot)[0];
  const { u, cols } = fine.slot >= each * 0.75 ? fine : options[2];
  return u ? { u, cols } : { u: 1, cols: 1 };
}

export function drawScene(ctx: Ctx, s: Scene) {
  const { w, h, scale, city, t } = s;
  const stage = s.stage * scale;
  const depth = Math.round(stage * 0.36);
  const horizon = h - depth;
  const px = Math.max(2, Math.round(Math.min(8, 4 + w / scale / 400) * scale));
  ctx.clearRect(0, 0, w, h);

  sun(ctx, Math.round(w / 2), horizon, Math.min(w * 0.46, horizon * 0.8, 620 * scale), px);
  clouds(ctx, s, horizon, px);
  hills(ctx, w, horizon, stage * 0.34, px);
  floor(ctx, w, h, horizon, scale);

  const count = city.lots.length;
  const { u, cols } = fit(Math.min(w * 0.96, 1500 * scale), count);
  const slot = u * (cols + 1);
  const left = Math.round((w - slot * count + u) / 2);
  // On a phone the street is narrow, so the towers stay in proportion to it.
  const max = Math.min(stage * 0.56, slot * count * 0.36);
  const tallest = city.lots.reduce((a, l, i) => (l.height > city.lots[a].height ? i : a), 0);
  city.lots.forEach((lot, i) => {
    // January goes up first; each building takes a third of the time.
    const p = clamp((t / RISE - (i / count) * 0.65) / 0.35);
    building(
      ctx,
      lot,
      i,
      { x: left + i * slot, ground: horizon, u, cols, max, rise: 1 - (1 - p) ** 3 },
      i === tallest,
      Math.floor(t) % 2 === 0,
    );
  });

  // Month signs along the street, shortened when there's no room.
  const size = Math.max(12, Math.min(15, w / scale / 90)) * scale;
  ctx.font = `500 ${size}px ${s.family}`;
  ctx.fillStyle = "#4a5565";
  ctx.textBaseline = "top";
  const room = (slot * count) / city.signs.length;
  const short = ctx.measureText("May").width * 1.25 > room;
  city.signs.forEach((sign) => {
    const label = short && city.signs.length === 12 ? sign.label[0] : sign.label;
    ctx.fillText(label, left + sign.lot * slot, horizon + 6 * scale);
  });

  gate(ctx, Math.round(w / 2), horizon + depth * 0.46, Math.min(stage * 0.4, max * 0.7));
}
