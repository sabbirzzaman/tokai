import { lightOf } from "../city/draw";

/**
 * The drone show: a swarm that lifts off the roofs, spells out the count and
 * then the new year. Every drone belongs to an active day and takes the color
 * of its time of year when that day is counted. Where a drone is depends only
 * on the time, so every frame can be drawn on its own.
 */

type Ctx = CanvasRenderingContext2D;
type Point = [number, number];

/** People with few active days get more than one drone a day, or the signs would have holes. */
const FLEET = 180;
export const dronesPerDay = (days: number) => Math.max(1, Math.ceil(FLEET / Math.max(1, days)));

const { PI } = Math;
/** Part of an ellipse as short lines. Angles in half turns, clockwise from the right. */
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number) =>
  Array.from({ length: 33 }, (_, i): Point => {
    const a = (from + ((to - from) * i) / 32) * PI;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });

const SIX: Point[][] = [
  [...arc(0.56, 0.66, 0.56, 0.66, 1.42, 1), ...arc(0.29, 0.7, 0.29, 0.3, 1, -1)],
];
/** Digits as single lines, 1 high with the top at 0. */
const DIGITS: { wide: number; lines: Point[][] }[] = [
  { wide: 0.6, lines: [arc(0.3, 0.5, 0.3, 0.5, -0.5, 1.5)] },
  {
    wide: 0.26,
    lines: [
      [
        [0, 0.2],
        [0.26, 0],
        [0.26, 1],
      ],
    ],
  },
  { wide: 0.58, lines: [[...arc(0.29, 0.29, 0.29, 0.29, 1, 2.2), [0, 1], [0.58, 1]]] },
  {
    wide: 0.56,
    lines: [[...arc(0.27, 0.24, 0.25, 0.24, 1.1, 2.5), ...arc(0.27, 0.74, 0.29, 0.26, 1.5, 2.9)]],
  },
  {
    wide: 0.62,
    lines: [
      [
        [0.46, 1],
        [0.46, 0],
        [0, 0.7],
        [0.62, 0.7],
      ],
    ],
  },
  {
    wide: 0.56,
    lines: [[[0.52, 0], [0.08, 0], [0.04, 0.46], ...arc(0.26, 0.69, 0.3, 0.31, 1.25, 2.85)]],
  },
  { wide: 0.58, lines: SIX },
  {
    wide: 0.56,
    lines: [
      [
        [0, 0],
        [0.56, 0],
        [0.18, 1],
      ],
    ],
  },
  {
    wide: 0.58,
    lines: [arc(0.29, 0.235, 0.24, 0.235, 0.5, 2.5), arc(0.29, 0.735, 0.29, 0.265, -0.5, 1.5)],
  },
  { wide: 0.58, lines: SIX.map((line) => line.map(([x, y]): Point => [0.58 - x, 1 - y])) },
];
const SPACE = 0.24;

function signLines(text: string): Point[][] {
  const digits = [...text].map((ch) => DIGITS[Number(ch)]);
  let x = -(digits.reduce((sum, d) => sum + d.wide, 0) + SPACE * (digits.length - 1)) / 2;
  return digits.flatMap(({ wide, lines }) => {
    const left = x;
    x += wide + SPACE;
    return lines.map((line) => line.map(([px, py]): Point => [left + px, py]));
  });
}

const lengthOf = (line: Point[]) =>
  line.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - line[i][0], y - line[i][1]), 0);

/** `count` points evenly along a line, moved sideways by `aside`. */
function along(line: Point[], count: number, aside: number): Point[] {
  const step = lengthOf(line) / Math.max(1, count - 1);
  const out: Point[] = [];
  let walked = 0;
  for (let i = 1; i < line.length && out.length < count; i++) {
    const [[ax, ay], [bx, by]] = [line[i - 1], line[i]];
    const long = Math.hypot(bx - ax, by - ay);
    if (!long) continue;
    while (out.length < count && out.length * step <= walked + long + 1e-9) {
      const k = (out.length * step - walked) / long;
      out.push([
        ax + (bx - ax) * k - ((by - ay) / long) * aside,
        ay + (by - ay) * k + ((bx - ax) / long) * aside,
      ]);
    }
    walked += long;
  }
  return out;
}

/** Points that spell a number, from left to right: 1 high, centered on 0. */
export function sign(text: string, most: number): { points: Point[]; gap: number } {
  const lines = signLines(text);
  const total = lines.reduce((sum, line) => sum + lengthOf(line), 0);
  // Two rows, unless that leaves holes. Never closer together than drones fly.
  const rows = (total * 2) / most > 0.1 ? 1 : 2;
  const gap = Math.max(0.056, (total * rows) / most);
  const points = lines.flatMap((line) =>
    Array.from({ length: rows }, (_, r) =>
      along(
        line,
        Math.max(2, Math.floor(lengthOf(line) / gap) + (rows === 1 ? 0 : 1)),
        (r - (rows - 1) / 2) * gap,
      ),
    ).flat(),
  );
  while (points.length > most) points.splice(Math.floor(points.length / 2), 1);
  return { points: points.sort((a, b) => a[0] - b[0] || a[1] - b[1]), gap };
}

type Shape = {
  /** For every drone, its point in the sign, or null for a place in the ring below it. */
  at: (Point | null)[];
  /** For the ring: which circle, and how far around it in turns. */
  ring: { circle: number; turn: number }[];
  gap: number;
};

const shapes = new Map<string, Shape>();
/** Shares the swarm between a sign and the ring it stands on. */
function shape(text: string, fleet: number, share: number): Shape {
  const key = `${text}|${fleet}`;
  const made = shapes.get(key);
  if (made) return made;
  const { points, gap } = sign(text, Math.floor(fleet * share));
  const at: (Point | null)[] = [];
  const ring: Shape["ring"] = [];
  const spare = fleet - points.length;
  const alone = share === 1;
  const circles = Math.max(1, Math.round(spare / 56));
  let used = 0;
  let k = 0;
  for (let i = 0; i < fleet; i++) {
    // Spread evenly, and in order, so drones cross the sky as little as possible.
    if (used < Math.round(((i + 1) * points.length) / fleet)) {
      at.push(points[used++]);
      ring.push({ circle: 0, turn: 0 });
    } else if (alone) {
      // No ring under this one: the few left over fly right behind another drone.
      at.push(points[Math.max(0, used - 1)]);
      ring.push({ circle: 0, turn: 0 });
    } else {
      at.push(null);
      ring.push({ circle: k % circles, turn: k / Math.max(1, spare) });
      k++;
    }
  }
  const out = { at, ring, gap };
  if (shapes.size > 80) shapes.clear();
  shapes.set(key, out);
  return out;
}

/** Repeatable pseudo-random number from 0 to 1. */
function rnd(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const smooth = (p: number) => clamp(p) ** 2 * (3 - 2 * clamp(p));

const sprites = new Map<string, HTMLCanvasElement>();
const SPRITE = 64;
/** A drone's light, drawn once per color. The white-hot middle is a fifth of it. */
function sprite(color: string): HTMLCanvasElement {
  const made = sprites.get(color);
  if (made) return made;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SPRITE;
  const g = canvas.getContext("2d")!;
  const c = SPRITE / 2;
  const light = g.createRadialGradient(c, c, 0, c, c, c);
  light.addColorStop(0, "#ffffff");
  light.addColorStop(0.13, "#ffffff");
  light.addColorStop(0.24, color);
  light.addColorStop(0.32, color + "66");
  light.addColorStop(1, color + "00");
  g.fillStyle = light;
  g.fillRect(0, 0, SPRITE, SPRITE);
  sprites.set(color, canvas);
  return canvas;
}

/** Before its day is counted. */
const WAITING = "#aab4e8";

export type Swarm = {
  /** Seconds since the count began, and how long the count is. */
  t: number;
  count: number;
  /** One entry per active day: when it's counted, how far into the year it is, its roof. */
  days: { at: number; when: number; roof: Point }[];
  /** Middle of the picture, and the foot and height of the signs. */
  x: number;
  number: { foot: number; high: number };
  year: { foot: number; high: number; text: string };
  /** No flying: the lights just change from one sign to the next. */
  calm?: boolean;
};

export function drawDrones(ctx: Ctx, s: Swarm) {
  const each = dronesPerDay(s.days.length);
  const fleet = s.days.length * each;
  const { t, count } = s;
  if (!fleet || t < (s.calm ? 0 : -1.05)) return;

  const spot = (text: string, i: number, big: Swarm["number"], share: number) => {
    const { at, ring, gap } = shape(text, fleet, share);
    const point = at[i];
    const dot = clamp(gap * big.high * 0.27, 0.8, 3.4);
    if (point) return [s.x + point[0] * big.high, big.foot + (point[1] - 1) * big.high, dot, 1];
    const { circle, turn } = ring[i];
    const spin = s.calm ? 0 : t * (circle % 2 ? -0.05 : 0.05);
    const a = (turn + spin) * PI * 2;
    const wide = big.high * (0.66 + circle * 0.17);
    const near = (Math.sin(a) + 1) / 2;
    return [
      s.x + Math.cos(a) * wide,
      big.foot + big.high * 0.13 + Math.sin(a) * wide * 0.13,
      dot * (0.6 + 0.4 * near),
      0.3 + 0.55 * near,
    ];
  };
  /** Where drone `i` belongs in a step of the show: -1 the roof, 0 to 11 the count, 12 the new year. */
  const place = (step: number, i: number): number[] => {
    if (step < 0) return [...s.days[Math.floor(i / each)].roof, 0.8, 0];
    if (step < count) return spot(String(count - step), i, s.number, 0.72);
    return spot(s.year.text, i, s.year, 1);
  };

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < fleet; i++) {
    const day = s.days[Math.floor(i / each)];
    const slack = rnd(i, 11);
    const step =
      t >= count ? count : Math.max(0, Math.floor(t + (s.calm ? 0 : 0.16 - 0.1 * slack)));
    let [x, y, dot, bright] = place(Math.min(step, t < count ? count - 1 : count), i);
    let moving = 0;

    if (s.calm) {
      bright *= clamp((t - step) / 0.3);
    } else {
      // From the last place to this one, on a slight curve.
      const begin = step === 0 ? -1.05 + 0.25 * slack : step - 0.16 + 0.1 * slack;
      const p = step === count ? 1 : clamp((t - begin) / (step === 0 ? 0.8 : 0.36));
      if (p < 1) {
        const from = place(step - 1, i);
        const k = smooth(p);
        const bend = Math.sin(k * PI) * (slack - 0.5) * 0.5;
        const [dx, dy] = [x - from[0], y - from[1]];
        x = from[0] + dx * k - dy * bend;
        y = from[1] + dy * k + dx * bend;
        dot = from[2] + (dot - from[2]) * k;
        bright = from[3] + (bright - from[3]) * k;
        moving = Math.sin(k * PI);
      }
      // The last sign falls into a ball of light, which opens as the new year.
      const heart = [s.x, s.number.foot - s.number.high / 2];
      const [turn, far] = [
        rnd(i, 12) * PI * 2 + t * 5,
        Math.sqrt(rnd(i, 13)) * s.number.high * 0.12,
      ];
      const ball = [heart[0] + Math.cos(turn) * far, heart[1] + Math.sin(turn) * far];
      const pull = t < count ? smooth((t - (count - 0.5) - 0.12 * slack) / 0.34) : 1;
      if (t < count && pull > 0) {
        x += (ball[0] - x) * pull;
        y += (ball[1] - y) * pull;
        bright += (1 - bright) * pull;
      } else if (t >= count) {
        const q = clamp((t - count - 0.2 * slack) / 0.9) - 1;
        // Flies a little past its place and comes back.
        const k = 1 + 2.2 * q ** 3 + 1.2 * q ** 2;
        x = ball[0] + (x - ball[0]) * k;
        y = ball[1] + (y - ball[1]) * k;
      }
      // Hovering, which dies down so the last picture can stand still.
      const calm = dot * 0.35 * (1 - clamp((t - count - 1) / 2));
      x += Math.sin(t * 2.3 + slack * 40) * calm;
      y += Math.cos(t * 1.9 + slack * 70) * calm;
    }

    const lit = t - day.at;
    const flash = s.calm ? 0 : lit < 0 ? 0 : clamp(1 - lit / 0.45);
    ctx.globalAlpha = clamp(bright * (lit < 0 ? 0.9 : 1));
    const r = dot * (lit < 0 ? 4 : 5) * (1 + 0.9 * flash + 0.15 * moving);
    ctx.drawImage(sprite(lit < 0 ? WAITING : lightOf(day.when)), x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
}
