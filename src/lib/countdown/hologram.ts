import { alpha, mix } from "../city/draw";

/**
 * Numbers as holograms: see-through glass with scan lines, split colors at the
 * edges, and slices that tear sideways when the signal glitches. What is slow
 * to draw is kept, so a frame is only a few dozen copies.
 */

type Ctx = CanvasRenderingContext2D;

export type Hologram = {
  text: string;
  /** Font family. */
  font: string;
  /** Middle, foot and height of the number. */
  x: number;
  foot: number;
  high: number;
  /** Colors at its left and right ends. */
  from: string;
  to: string;
  /** 0 is a clean picture, 1 the start of a glitch. `seed` picks which slices tear. */
  glitch?: number;
  seed?: number;
  /** 0 to 1, how bright. */
  light?: number;
  /** Height it's squeezed to, as it switches on and off. */
  open?: number;
  /** Moves a brighter band down the glass, in seconds. */
  scan?: number;
};

type Sign = {
  body: HTMLCanvasElement;
  /** The same outline in pink and in cyan, seen where the colors split. */
  ghosts: HTMLCanvasElement[];
  air: HTMLCanvasElement;
  mirror: HTMLCanvasElement;
  /** Size of the layers, the space around the letters, and that of the glow. */
  w: number;
  h: number;
  pad: number;
  spread: number;
};

/** Repeatable pseudo-random number from 0 to 1. */
function rnd(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** The last few signs. They are large, so no more than the next one or two are kept. */
const signs = new Map<string, Sign>();
const KEPT = 4;

function makeSign(o: Hologram, scale: number): Sign {
  const { text, font, high, from, to } = o;
  const key = [text, font, Math.round(high * scale), from, to].join("|");
  const kept = signs.get(key);
  if (kept) return kept;

  const face = `700 ${high / 0.7}px ${font}`;
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = face;
  const wide = probe.measureText(text).width;
  const pad = high * 0.1;
  const spread = high * 0.6;
  const [w, h] = [wide + pad * 2, high + pad * 2];

  const layer = (lw: number, lh: number, k: number, paint: (g: Ctx) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(lw * k));
    canvas.height = Math.max(1, Math.ceil(lh * k));
    const g = canvas.getContext("2d")!;
    g.scale(canvas.width / lw, canvas.height / lh);
    g.font = face;
    g.lineJoin = "round";
    paint(g);
    return canvas;
  };
  const tint = (g: Ctx, left: number, a: number) => {
    const color = g.createLinearGradient(left, 0, left + wide, 0);
    color.addColorStop(0, alpha(from, a));
    color.addColorStop(0.5, alpha(mix(from, to, 0.5), a));
    color.addColorStop(1, alpha(to, a));
    return color;
  };

  const body = layer(w, h, scale, (g) => {
    g.fillStyle = tint(g, pad, 0.5);
    g.fillText(text, pad, pad + high);
    // Scan lines inside the glass, stronger toward the projector.
    g.globalCompositeOperation = "source-atop";
    const step = Math.max(3, high / 62);
    for (let y = 0, i = 0; y < h; y += step, i++) {
      const extra = rnd(i, 2) > 0.9 ? 0.4 : 0;
      g.fillStyle = tint(g, pad, Math.min(1, 0.45 + 0.45 * (y / h) ** 2 + extra));
      g.fillRect(0, y, w, step * 0.5);
    }
    g.globalCompositeOperation = "source-over";
    g.lineWidth = Math.max(1.4, high * 0.014);
    g.strokeStyle = "rgba(235,250,255,0.95)";
    g.strokeText(text, pad, pad + high);
  });
  const ghosts = ["#ff2b84", "#2fe6ff"].map((color) =>
    layer(w, h, scale, (g) => {
      g.lineWidth = Math.max(1.4, high * 0.016);
      g.strokeStyle = color;
      g.strokeText(text, pad, pad + high);
    }),
  );
  // Its light in the air. Soft, so a small picture of it is enough.
  const soft = Math.min(scale, 0.5);
  const air = layer(wide + spread * 2, high + spread * 2, soft, (g) => {
    g.fillStyle = tint(g, spread, 0.55);
    g.shadowColor = mix(from, to, 0.5);
    for (const blur of [0.32, 0.08]) {
      g.shadowBlur = high * blur * soft;
      g.fillText(text, spread, spread + high);
    }
    g.shadowBlur = 0;
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = "#000";
    g.fillText(text, spread, spread + high);
  });
  // Upside down for the wet street, small enough to come out blurred.
  const mirror = layer(w, h, Math.min(scale, 60 / high), (g) => {
    g.save();
    g.translate(0, pad + high);
    g.scale(1, -1);
    g.drawImage(body, 0, 0, w, h);
    g.restore();
    g.globalCompositeOperation = "destination-in";
    const fade = g.createLinearGradient(0, 0, 0, high);
    fade.addColorStop(0, "rgba(0,0,0,1)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  });

  const sign = { body, ghosts, air, mirror, w, h, pad, spread };
  signs.set(key, sign);
  if (signs.size > KEPT) signs.delete(signs.keys().next().value!);
  return sign;
}

/** Makes a sign ahead of time, so it's ready the moment it's needed. */
export function prepare(ctx: Ctx, o: Hologram) {
  makeSign(o, ctx.getTransform().a || 1);
}

export function drawHologram(ctx: Ctx, o: Hologram) {
  const { x, foot, high, glitch = 0, seed = 0, light = 1, open = 1 } = o;
  if (light <= 0 || open <= 0) return;
  const sign = makeSign(o, ctx.getTransform().a || 1);
  const { body, ghosts, air, w, h, pad, spread } = sign;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(x, foot - high / 2);
  ctx.scale(1 + (1 - open) * 0.25, open);
  ctx.translate(-w / 2, -h / 2);
  ctx.globalAlpha = light;
  const out = spread - pad;
  ctx.drawImage(air, -out, -out, w + out * 2, h + out * 2);

  /** A slice of every layer, pushed aside, with the colors pulled apart. */
  const slice = (y: number, tall: number, aside: number) => {
    const split = high * (aside ? 0.045 : 0.012 + 0.02 * glitch);
    const part = (from: HTMLCanvasElement, dx: number, a: number) => {
      const k = from.height / h;
      ctx.globalAlpha = a * light;
      ctx.drawImage(from, 0, y * k, from.width, tall * k, aside + dx, y, w, tall);
    };
    part(ghosts[0], -split, 0.8);
    part(ghosts[1], split, 0.8);
    part(body, 0, 1);
  };
  if (glitch > 0) {
    for (let y = 0, i = 0; y < h; i++) {
      const tall = Math.min(h - y, h * (0.014 + 0.05 * rnd(i, seed)));
      const torn = rnd(i, seed + 1) < 0.12 + 0.45 * glitch;
      slice(y, tall, torn ? (rnd(i, seed + 2) - 0.5) * high * 0.4 * glitch : 0);
      y += tall;
    }
  } else {
    slice(0, h, 0);
  }
  if (o.scan !== undefined) {
    const tall = h * 0.07;
    const y = ((o.scan * 0.45) % 1) * (h - tall);
    ctx.globalAlpha = 0.55 * light;
    const k = body.height / h;
    ctx.drawImage(body, 0, y * k, body.width, tall * k, 0, y, w, tall);
  }
  ctx.restore();
}

/** The number in the wet street below it, broken up by ripples. */
export function drawReflection(ctx: Ctx, o: Hologram, y: number, long: number, t: number) {
  const { mirror, w, h, pad } = makeSign(o, ctx.getTransform().a || 1);
  const k = mirror.height / h;
  const step = Math.max(3, long / 60);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let d = 0, i = 0; d < long; d += step, i++) {
    const from = (d / long) * (h - pad);
    ctx.globalAlpha = (o.light ?? 1) * (0.4 + 0.25 * rnd(i, 5));
    ctx.drawImage(
      mirror,
      0,
      from * k,
      mirror.width,
      Math.max(1, (step / long) * (h - pad) * k),
      o.x - w / 2 + Math.sin(d * 0.16 + t * 3) * 1.6 * (1 + d / 70),
      y + d,
      w,
      step,
    );
  }
  ctx.restore();
}
