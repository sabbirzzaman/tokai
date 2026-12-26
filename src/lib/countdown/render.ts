import { drawFrame, END } from "./draw";
import type { Show } from "./show";

/** Makes the still image and the video in the browser. Nothing is uploaded. */

/** `inset` keeps the bottom of a story clear, where apps put their reply bar. */
export const SIZES = {
  story: { w: 1080, h: 1920, inset: 230 },
  post: { w: 1080, h: 1350, inset: 0 },
} as const;
export type Size = keyof typeof SIZES;

/** The page's font for canvas text, once it has loaded. */
export async function canvasFont(): Promise<string> {
  const css = getComputedStyle(document.documentElement);
  const family = `${css.getPropertyValue("--font-bricolage") || "sans-serif"}, sans-serif`;
  await Promise.all([
    document.fonts.load(`800 100px ${family}`),
    document.fonts.load(`500 100px ${family}`),
  ]).catch(() => undefined);
  return family;
}

function sheet(size: Size) {
  const canvas = document.createElement("canvas");
  canvas.width = SIZES[size].w;
  canvas.height = SIZES[size].h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  return { canvas, ctx };
}

export async function renderStill(show: Show, size: Size): Promise<File> {
  const family = await canvasFont();
  const { canvas, ctx } = sheet(size);
  drawFrame(ctx, { ...SIZES[size], t: END, show, family });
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

/** Records the countdown in real time, so it takes as long as it lasts. */
export async function renderVideo(
  show: Show,
  onProgress: (seconds: number) => void,
  signal: AbortSignal,
): Promise<File> {
  const type = videoType();
  if (!type) throw new Error("no mp4");
  const family = await canvasFont();
  const { canvas, ctx } = sheet("story");
  const frame = (t: number) => drawFrame(ctx, { ...SIZES.story, t, show, family });
  frame(0);

  const recorder = new MediaRecorder(canvas.captureStream(30), {
    mimeType: type,
    videoBitsPerSecond: 10_000_000,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error("recording failed"));
  });

  recorder.start(1000);
  const start = performance.now();
  const length = END + 1;
  await new Promise<void>((resolve, reject) => {
    const tick = () => {
      const t = (performance.now() - start) / 1000;
      if (signal.aborted) return reject(new DOMException("Stopped", "AbortError"));
      // A hidden tab stops drawing, which would leave a hole in the video.
      if (document.hidden) return reject(new Error("hidden"));
      frame(t);
      onProgress(Math.min(t, length));
      if (t < length) requestAnimationFrame(tick);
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
