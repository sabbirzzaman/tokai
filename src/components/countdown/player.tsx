"use client";

import { useEffect, useRef } from "react";
import { drawFrame, END } from "@/lib/countdown/draw";
import { canvasFont } from "@/lib/fonts";
import { SIZES, type Size } from "@/lib/countdown/render";
import type { Show } from "@/lib/countdown/show";
import { formatInt } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Plays the countdown on a canvas that fills its box. `startAt` is a moment in
 * time (ms), so it can be set ahead to land on midnight. Null shows the last
 * frame.
 */
export function Player({
  show,
  startAt,
  onEnd,
  inset = 0,
  size,
  sample = false,
  className,
}: {
  show: Show;
  startAt: number | null;
  onEnd?: () => void;
  /** CSS pixels at the bottom to keep clear for buttons. */
  inset?: number;
  /** Previews an image size, laid out exactly as it will be saved. */
  size?: Size;
  sample?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const endRef = useRef(onEnd);
  useEffect(() => {
    endRef.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let family: string | null = null;
    let raf = 0;
    let ended = false;

    const draw = () => {
      if (!family || !canvas.width) return;
      const scale = canvas.width / canvas.clientWidth;
      const t = startAt === null ? END : (Date.now() - startAt) / 1000;
      drawFrame(ctx, {
        w: canvas.width,
        h: canvas.height,
        t,
        show,
        family,
        inset: size ? (SIZES[size].inset * canvas.width) / SIZES[size].w : inset * scale,
        sample,
      });
      if (t < END) raf = requestAnimationFrame(draw);
      else if (startAt !== null && !ended) {
        ended = true;
        endRef.current?.();
      }
    };
    const redraw = () => {
      cancelAnimationFrame(raf);
      draw();
    };
    const resize = new ResizeObserver(() => {
      const scale = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      redraw();
    });
    resize.observe(canvas);
    canvasFont().then((f) => {
      family = f;
      redraw();
    });
    return () => {
      family = null;
      cancelAnimationFrame(raf);
      resize.disconnect();
    };
  }, [show, startAt, inset, size, sample]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`${sample ? "Sample: " : ""}${show.year} with AI as a 12-second countdown. ${formatInt(show.days)} active days, ${formatInt(show.prompts)} prompts.`}
      className={cn("block size-full", className)}
    />
  );
}
