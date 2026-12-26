import { ROOF, WORDMARK } from "./brand";

/** Pieces that several canvas pictures share: the logo and neon lettering. */

type Ctx = CanvasRenderingContext2D;

export function drawLogo(ctx: Ctx, x: number, y: number, height: number) {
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

type Sign = { picture: HTMLCanvasElement; width: number; edge: number; base: number };
/** Lit signs, kept because their glow is slow to draw. Oldest out first. */
const signs = new Map<string, Sign>();
const KEPT = 40;

function makeSign(s: string, size: number, color: string, tube: string, scale: number): Sign {
  const key = [s, Math.round(size * scale), color, tube].join("|");
  const kept = signs.get(key);
  if (kept) return kept;
  const font = `400 ${size}px ${tube}`;
  const [edge, base] = [size, size * 1.8];
  const sheet = () => {
    const canvas = document.createElement("canvas");
    const g = canvas.getContext("2d")!;
    g.font = font;
    const width = g.measureText(s).width;
    canvas.width = Math.ceil((width + edge * 2) * scale);
    canvas.height = Math.ceil(size * 3 * scale);
    g.scale(scale, scale);
    g.font = font;
    return { canvas, g, width };
  };

  // The glass: a white-hot core, colored inward from the edges of the letters.
  const glass = sheet();
  glass.g.fillStyle = "#fff3f9";
  glass.g.fillText(s, edge, base);
  glass.g.globalCompositeOperation = "source-atop";
  glass.g.strokeStyle = color;
  glass.g.lineJoin = "round";
  for (const [width, alpha] of [
    [0.078, 0.3],
    [0.064, 0.4],
    [0.05, 0.6],
    [0.036, 1],
  ]) {
    glass.g.globalAlpha = alpha;
    glass.g.lineWidth = size * width;
    glass.g.strokeText(s, edge, base);
  }

  // Its light in the air goes underneath.
  const { canvas, g, width } = sheet();
  g.fillStyle = color;
  g.shadowColor = color;
  for (const [blur, alpha] of [
    [0.36, 0.55],
    [0.1, 0.8],
  ]) {
    g.globalAlpha = alpha;
    g.shadowBlur = size * blur * scale;
    g.fillText(s, edge, base);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.shadowBlur = 0;
  g.globalAlpha = 1;
  g.drawImage(glass.canvas, 0, 0);

  const sign = { picture: canvas, width, edge, base };
  signs.set(key, sign);
  if (signs.size > KEPT) signs.delete(signs.keys().next().value!);
  return sign;
}

/**
 * Letters as lit glass tubes, with their baseline at `y`. `pop` makes them
 * larger around their middle without drawing them again.
 */
export function drawNeon(
  ctx: Ctx,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  tube: string,
  { center = false, pop = 1 } = {},
) {
  const scale = ctx.getTransform().a || 1;
  const { picture, width, edge, base } = makeSign(s, size, color, tube, scale);
  const left = center ? x - width / 2 : x;
  const [mx, my] = [left + width / 2, y - size * 0.36];
  ctx.save();
  ctx.translate(mx, my);
  ctx.scale(pop, pop);
  ctx.drawImage(
    picture,
    left - edge - mx,
    y - base - my,
    picture.width / scale,
    picture.height / scale,
  );
  ctx.restore();
}
