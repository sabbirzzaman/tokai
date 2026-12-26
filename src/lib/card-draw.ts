import { ROOF, SITE, WORDMARK } from "./brand";
import { CARD_FORMATS, CARD_LIGHTS, type CardData, type CardFormat, type CardLight } from "./card";
import { drawCity, drawWeather, type Scene } from "./city/draw";
import type { PeriodCity } from "./city/period";
import { canvasFont, tubeFont } from "./fonts";
import { formatPct } from "./format";
import { TOOLS } from "./tools";

/**
 * Draws the share card in the browser: the person's city, with their numbers
 * in the sky. Nothing is uploaded. Sizes are half the image's pixels.
 */

type Ctx = CanvasRenderingContext2D;
type Fonts = { text: string; tube: string };

const SCALE = 2;
const PAD = 40;
const INK = "#eef0fb";
const SOFT = "#b3b7d4";
const NIGHT = "#07070f";
const SUN = "#ffc83d";

/** Sets the font at the largest size up to `size` that fits, and returns it. */
function fit(ctx: Ctx, s: string, size: number, weight: number, family: string, room: number) {
  ctx.font = `${weight} ${size}px ${family}`;
  const wide = ctx.measureText(s).width;
  const fitted = wide > room ? (size * room) / wide : size;
  ctx.font = `${weight} ${fitted}px ${family}`;
  return fitted;
}

/** Letters as lit glass tubes: a white-hot core, colored glass, light in the air. */
function neon(
  ctx: Ctx,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  tube: string,
) {
  const font = `400 ${size}px ${tube}`;
  ctx.font = font;
  const edge = size * 0.4;
  const wide = ctx.measureText(s).width + edge * 2;
  const glass = document.createElement("canvas");
  glass.width = Math.ceil(wide * SCALE);
  glass.height = Math.ceil(size * 2 * SCALE);
  const g = glass.getContext("2d");
  if (!g) return;
  g.scale(SCALE, SCALE);
  g.font = font;
  g.fillStyle = "#fff3f9";
  g.fillText(s, edge, size * 1.4);
  // Color the letters inward from their edges, softer toward the middle.
  g.globalCompositeOperation = "source-atop";
  g.strokeStyle = color;
  g.lineJoin = "round";
  for (const [width, alpha] of [
    [0.078, 0.3],
    [0.064, 0.4],
    [0.05, 0.6],
    [0.036, 1],
  ]) {
    g.globalAlpha = alpha;
    g.lineWidth = size * width;
    g.strokeText(s, edge, size * 1.4);
  }

  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  for (const [blur, alpha] of [
    [0.36, 0.55],
    [0.1, 0.8],
  ]) {
    ctx.globalAlpha = alpha;
    ctx.shadowBlur = size * blur * SCALE;
    ctx.fillText(s, x, y);
  }
  ctx.restore();
  ctx.drawImage(glass, x - edge, y - size * 1.4, glass.width / SCALE, glass.height / SCALE);
}

function logo(ctx: Ctx, x: number, y: number, height: number) {
  ctx.save();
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

/** A plate with two cut corners, like the buttons. */
function plate(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  const c = h * 0.26;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + c);
  ctx.fill();
}

/** Everything in the sky. Returns where it ends, so the city can fit below. */
function words(ctx: Ctx, d: CardData, format: CardFormat, light: string, f: Fonts): number {
  const story = format === "story";
  const right = CARD_FORMATS[format].w / SCALE - PAD;
  const room = right - PAD;
  let y = CARD_FORMATS[format].top / SCALE;
  const say = (s: string, x: number, at: number, size: number, weight: number, color: string) => {
    const fitted = fit(ctx, s, size, weight, f.text, right - x);
    ctx.fillStyle = color;
    ctx.fillText(s, x, at);
    return fitted;
  };
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  logo(ctx, PAD, y, 30);
  ctx.font = `600 15px ${f.text}`;
  const corner = d.sample ? "Sample data" : SITE;
  const wide = ctx.measureText(corner).width;
  if (d.sample) plate(ctx, right - wide - 20, y + 2, wide + 20, 27, SUN);
  ctx.fillStyle = d.sample ? NIGHT : SOFT;
  ctx.fillText(corner, right - wide - (d.sample ? 10 : 0), y + 21);

  y += story ? 92 : 76;
  say(d.heading, PAD, y, 38, 700, INK);
  if (d.archetype) {
    y += 30;
    say(d.archetype, PAD, y, 21, 600, SUN);
  }

  const size = fit(ctx, d.sign, story ? 168 : 138, 400, f.tube, room - 8);
  y += (story ? 38 : 26) + size * 0.76;
  neon(ctx, d.sign, PAD - size * 0.03, y, size, light, f.tube);
  y += story ? 48 : 42;
  say(d.about, PAD, y, 21, 500, INK);
  if (d.multiple) {
    y += 17;
    ctx.font = `700 25px ${f.text}`;
    const w = ctx.measureText(d.multiple.times).width + 24;
    plate(ctx, PAD, y, w, 37, SUN);
    ctx.fillStyle = NIGHT;
    ctx.fillText(d.multiple.times, PAD + 12, y + 27);
    say(d.multiple.of, PAD + w + 13, y + 26, 21, 500, INK);
    y += 37;
  }

  y += story ? 56 : 48;
  // Spread from edge to edge, with smaller numbers if they'd come too close.
  let big = 28;
  let widths: number[];
  do {
    widths = d.stats.map((s) => {
      ctx.font = `700 ${big}px ${f.text}`;
      const n = ctx.measureText(s.n).width;
      ctx.font = `500 15px ${f.text}`;
      return Math.max(n, ctx.measureText(s.label).width);
    });
  } while (widths.reduce((a, b) => a + b, 0) + 18 * (widths.length - 1) > room && --big > 16);
  const gap = (room - widths.reduce((a, b) => a + b, 0)) / Math.max(1, widths.length - 1);
  let left = PAD;
  d.stats.forEach((s, i) => {
    ctx.font = `700 ${big}px ${f.text}`;
    ctx.fillStyle = INK;
    ctx.fillText(s.n, left, y);
    ctx.font = `500 15px ${f.text}`;
    ctx.fillStyle = SOFT;
    ctx.fillText(s.label, left, y + 21);
    left += widths[i] + gap;
  });
  y += 21;

  if (d.split.length) {
    y += story ? 28 : 22;
    const gaps = 2 * (d.split.length - 1);
    const total = d.split.reduce((sum, s) => sum + Math.max(s.share, 0.02), 0);
    let x = PAD;
    for (const s of d.split) {
      const w = ((room - gaps) * Math.max(s.share, 0.02)) / total;
      ctx.fillStyle = TOOLS[s.tool].color;
      ctx.fillRect(x, y, w, 9);
      x += w + 2;
    }
    y += 27;
    x = PAD;
    ctx.font = `500 14px ${f.text}`;
    for (const s of d.split) {
      const label = `${TOOLS[s.tool].name} ${formatPct(s.share)}`;
      const w = ctx.measureText(label).width + 15;
      if (x > PAD && x + w > right) {
        x = PAD;
        y += 20;
      }
      ctx.fillStyle = TOOLS[s.tool].color;
      ctx.fillRect(x, y - 9, 9, 9);
      ctx.fillStyle = SOFT;
      ctx.fillText(label, x + 15, y);
      x += w + 18;
    }
  }
  return y;
}

export async function renderCard(
  data: CardData,
  place: PeriodCity,
  format: CardFormat,
  light: CardLight,
  name: string,
): Promise<File> {
  const [text, tube] = await Promise.all([canvasFont(), tubeFont()]);
  const { w, h, inset } = CARD_FORMATS[format];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.scale(SCALE, SCALE);

  // Written once to see where the words end, then again over the city.
  const say = () => words(ctx, data, format, CARD_LIGHTS[light], { text, tube });
  const ground = (h - inset) / SCALE;
  // The air traffic flies a little above the stage, so leave it some sky.
  const stage = Math.min(380, (ground - say()) / 1.17);
  const scene: Scene = {
    w: w / SCALE,
    h: ground,
    stage,
    city: place.city,
    year: place.year,
    sign: place.sign,
    t: 4,
    inside: null,
    family: text,
  };
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, w, h);
  drawCity(ctx, scene);
  drawWeather(ctx, scene);
  // A story goes on below the street, where apps cover it with buttons.
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, ground, w, h);
  say();

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("render failed");
  return new File([blob], name, { type: "image/png" });
}
