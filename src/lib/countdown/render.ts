import { canvasFont, tubeFont } from "../fonts";
import { drawFrame, END, RUN_UP, type Fonts, type Frame } from "./draw";
import type { Show } from "./show";

/** Makes the still image and the video in the browser. Nothing is uploaded. */

/** In image pixels. `top` and `inset` stay clear of what apps draw over a story. */
export const SIZES = {
  story: { w: 1080, h: 1920, top: 290, inset: 230 },
  post: { w: 1080, h: 1350, top: 130, inset: 0 },
} as const;
export type Size = keyof typeof SIZES;

/** The scene is drawn at half the image's size, like a phone's dense screen. */
export function sizeFrame(size: Size): Pick<Frame, "w" | "h" | "top" | "inset" | "brand"> {
  const { w, h, top, inset } = SIZES[size];
  return { w: w / 2, h: h / 2, top: top / 2, inset: inset / 2, brand: true };
}

export async function sceneFonts(): Promise<Fonts> {
  const [text, tube] = await Promise.all([canvasFont(), tubeFont()]);
  return { text, tube };
}

function sheet(size: Size) {
  const canvas = document.createElement("canvas");
  canvas.width = SIZES[size].w;
  canvas.height = SIZES[size].h;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("no canvas");
  ctx.scale(2, 2);
  return { canvas, ctx };
}

export async function renderStill(show: Show, size: Size): Promise<File> {
  const fonts = await sceneFonts();
  const { canvas, ctx } = sheet(size);
  drawFrame(ctx, { ...sizeFrame(size), t: END, show, fonts });
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("render failed");
  return new File([blob], `tokai-${show.year}-${size}.png`, { type: "image/png" });
}

// Story apps take MP4 and not WebM, so without MP4 we offer the still instead.
const VIDEO_TYPES = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/mp4"];

export function videoType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  if (!("captureStream" in HTMLCanvasElement.prototype)) return null;
  return VIDEO_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? null;
}

/** A moment at the gate before the count, and one on the last picture. */
const VIDEO_LEAD = RUN_UP + 0.4;
export const VIDEO_SECONDS = Math.ceil(VIDEO_LEAD + END + 1);

/** Records the countdown in real time, so it takes as long as it lasts. */
export async function renderVideo(
  show: Show,
  onProgress: (seconds: number) => void,
  signal: AbortSignal,
): Promise<File> {
  const type = videoType();
  if (!type) throw new Error("no mp4");
  const fonts = await sceneFonts();
  const { canvas, ctx } = sheet("story");
  const frame = (t: number) => drawFrame(ctx, { ...sizeFrame("story"), t, show, fonts });
  frame(-VIDEO_LEAD);

  const recorder = new MediaRecorder(canvas.captureStream(30), {
    mimeType: type,
    videoBitsPerSecond: 7_000_000,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error("recording failed"));
  });

  recorder.start(1000);
  const start = performance.now();
  await new Promise<void>((resolve, reject) => {
    const tick = () => {
      const t = (performance.now() - start) / 1000;
      if (signal.aborted) return reject(new DOMException("Stopped", "AbortError"));
      // A hidden tab stops drawing, which would leave a hole in the video.
      if (document.hidden) return reject(new Error("hidden"));
      frame(t - VIDEO_LEAD);
      onProgress(Math.min(t, VIDEO_SECONDS));
      if (t < VIDEO_SECONDS) requestAnimationFrame(tick);
      else resolve();
    };
    document.addEventListener("visibilitychange", () => document.hidden && tick(), {
      once: true,
      signal,
    });
    requestAnimationFrame(tick);
  }).finally(() => recorder.state !== "inactive" && recorder.stop());
  await stopped;
  return new File(chunks, `tokai-${show.year}.mp4`, { type: "video/mp4" });
}
