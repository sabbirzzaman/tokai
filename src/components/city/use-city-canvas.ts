"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { City } from "@/lib/city/city";
import { drawCity, drawPick, drawWeather, RISE, type Scene } from "@/lib/city/draw";
import { canvasFont } from "@/lib/fonts";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Keeps a skyline drawn on a canvas that fills its parent. The city rises
 * once, then only the weather moves. `stage` is the empty space at the bottom
 * the skyline is sized to, and `picks` are the buildings to light up.
 */
export function useCityCanvas({
  canvas: canvasRef,
  stage: stageRef,
  city,
  year,
  sign,
  picks,
}: {
  canvas: RefObject<HTMLCanvasElement | null>;
  stage: RefObject<HTMLElement | null>;
  city: City;
  year: number;
  /** What the gate says, when it isn't the year. */
  sign?: string;
  picks: number[];
}) {
  // What the drawing loop reads, so picking a building doesn't restart it.
  const live = useRef({ picks, lit: picks, amount: 0, repaint: () => {} });
  const key = picks.join();
  useEffect(() => {
    live.current.picks = key ? key.split(",").map(Number) : [];
    live.current.repaint();
  }, [key]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = canvas?.parentElement;
    const stage = stageRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !frame || !stage || !ctx) return;
    const now = live.current;
    const still = reducedMotion();
    const start = performance.now();
    const night = document.createElement("canvas");
    let kept = false;
    let raf = 0;
    let scale = 1;
    let family = "sans-serif";

    const draw = (time: number) => {
      const scene: Scene = {
        w: frame.clientWidth,
        h: frame.clientHeight,
        stage: stage.offsetHeight,
        city,
        year,
        sign,
        t: still ? RISE : (time - start) / 1000,
        inside: null,
        family,
      };
      if (now.picks.length) now.lit = now.picks;
      const goal = now.picks.length ? 1 : 0;
      now.amount = still ? goal : now.amount + (goal - now.amount) * 0.25;
      if (Math.abs(goal - now.amount) < 0.01) now.amount = goal;

      // Once it has risen the city stands still, so one drawing of it is kept.
      const risen = scene.t >= RISE;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (risen && !kept) {
        night.width = canvas.width;
        night.height = canvas.height;
        const store = night.getContext("2d", { alpha: false });
        store?.scale(scale, scale);
        if (store) drawCity(store, scene);
        kept = true;
      }
      if (risen) ctx.drawImage(night, 0, 0);
      ctx.scale(scale, scale);
      if (!risen) drawCity(ctx, scene);
      drawPick(ctx, scene, now.lit, now.amount);
      drawWeather(ctx, scene);
    };
    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      draw(time);
    };
    const again = () => {
      kept = false;
      draw(performance.now());
    };
    // Without motion there is no loop, so a new pick has to draw itself.
    now.repaint = still ? () => draw(performance.now()) : () => {};
    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = frame;
      if (!w || !h) return;
      // Sharp on dense screens, but never more than 4 million pixels.
      scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4e6 / (w * h)));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      again();
    });
    // Nothing runs while it's off screen.
    const view = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting && !still) raf = requestAnimationFrame(loop);
    });
    let mounted = true;
    canvasFont().then((loaded) => {
      if (!mounted) return;
      family = loaded;
      again();
    });
    resize.observe(frame);
    view.observe(frame);
    return () => {
      mounted = false;
      now.repaint = () => {};
      cancelAnimationFrame(raf);
      resize.disconnect();
      view.disconnect();
    };
  }, [canvasRef, stageRef, city, year, sign]);
}
