"use client";

import { useEffect, useRef } from "react";
import { drawFrame, drawRest, END, RUN_UP, type Fonts, type Frame } from "@/lib/countdown/draw";
import { sceneFonts, sizeFrame, type Size } from "@/lib/countdown/render";
import type { Show } from "@/lib/countdown/show";
import { formatInt } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Plays the countdown on a canvas that fills its box. `startAt` is a moment in
 * time (ms), so it can be set ahead to land on midnight. Null shows the last
 * picture.
 */
export function Player({
  show,
  startAt,
  onEnd,
  top = 0,
  inset = 0,
  size,
  sample = false,
  calm = false,
  className,
}: {
  show: Show;
  startAt: number | null;
  onEnd?: () => void;
  /** CSS pixels to keep clear, for the header and the buttons. */
  top?: number;
  inset?: number;
  /** Previews an image size, laid out exactly as it will be saved. */
  size?: Size;
  sample?: boolean;
  /** Lights the city up without walking through it. */
  calm?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const endRef = useRef(onEnd);
  useEffect(() => {
    endRef.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;
    let fonts: Fonts | null = null;
    let raf = 0;
    let ended = false;
    // Before the start and after the end the city stands still, so one picture
    // of it is kept and only the rain is drawn again. It may wait for hours.
    const picture = document.createElement("canvas");
    let kept: "before" | "after" | null = null;

    const draw = () => {
      if (!fonts || !canvas.width) return;
      const box = size
        ? sizeFrame(size)
        : { w: canvas.clientWidth, h: canvas.clientHeight, top, inset };
      const scale = canvas.width / box.w;
      const t = startAt === null ? END : (Date.now() - startAt) / 1000;
      const frame: Frame = { ...box, t, show, fonts, sample, calm };
      const over = t >= END;
      const rest = over ? "after" : t < -RUN_UP ? "before" : null;
      // A preview is a still, and so is everything without motion.
      const weather = !size && !calm;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (rest && kept === rest) ctx.drawImage(picture, 0, 0);
      ctx.scale(scale, scale);
      if (!rest || kept !== rest) {
        drawFrame(ctx, { ...frame, dry: rest !== null && weather });
        if (rest) {
          picture.width = canvas.width;
          picture.height = canvas.height;
          picture.getContext("2d", { alpha: false })?.drawImage(canvas, 0, 0);
          kept = rest;
        }
      }
      if (rest && weather) drawRest(ctx, frame, (performance.now() / 1000) % 3600);
      if (!over || weather) raf = requestAnimationFrame(draw);
      if (over && startAt !== null && !ended) {
        ended = true;
        endRef.current?.();
      }
    };
    const redraw = () => {
      cancelAnimationFrame(raf);
      kept = null;
      draw();
    };
    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      // Sharp on dense screens, but never more than 3 million pixels.
      const scale = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(3e6 / (w * h)));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      redraw();
    });
    resize.observe(canvas);
    sceneFonts().then((f) => {
      fonts = f;
      redraw();
    });
    return () => {
      fonts = null;
      cancelAnimationFrame(raf);
      resize.disconnect();
    };
  }, [show, startAt, top, inset, size, sample, calm]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`${sample ? "Sample: " : ""}${show.year} with AI as a 12-second countdown through a neon city. ${formatInt(show.days)} active days, ${formatInt(show.prompts)} prompts.`}
      className={cn("block size-full", className)}
    />
  );
}
