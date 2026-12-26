"use client";

import { Suspense, use, useEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { browser } from "react-dom";
import { buildCity } from "@/lib/city/city";
import { drawScene, RISE } from "@/lib/city/draw";
import { canvasFont } from "@/lib/countdown/render";
import { buildShow } from "@/lib/countdown/show";
import { formatInt } from "@/lib/format";
import { sampleRecords } from "@/lib/sample";
import { useTokAi } from "@/lib/store";

/** The person's own city when they have one, otherwise a sample. */
function Scene({ year, stageRef }: { year: number; stageRef: RefObject<HTMLDivElement | null> }) {
  use(browser("The city is drawn on a canvas from this browser's saved stats."));
  const { own } = useTokAi();
  const { show, mine } = useMemo(() => {
    const built = buildShow(own, year);
    return { show: built ?? buildShow(sampleRecords(), year), mine: built !== null };
  }, [own, year]);
  const city = useMemo(() => show && buildCity(show), [show]);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const stage = stageRef.current;
    if (!canvas || !ctx || !stage || !city) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let family = "";
    let start = 0;
    let raf = 0;
    let timer = 0;
    let visible = true;

    const draw = () => {
      if (!family || !canvas.width) return;
      drawScene(ctx, {
        w: canvas.width,
        h: canvas.height,
        scale: canvas.width / canvas.clientWidth,
        city,
        stage: stage.offsetHeight,
        t: still ? RISE : (performance.now() - start) / 1000,
        family,
      });
    };
    const rise = () => {
      draw();
      if (performance.now() - start < RISE * 1000 + 100) raf = requestAnimationFrame(rise);
    };
    // After the rise only clouds and a beacon move, in whole pixels, so a few
    // frames a second are enough. Nothing is drawn while it's out of view.
    const tick = () => {
      if (visible && !document.hidden) draw();
    };
    const resize = new ResizeObserver(() => {
      const scale = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      draw();
    });
    const view = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    resize.observe(canvas);
    view.observe(canvas);
    canvasFont().then((f) => {
      if (raf < 0) return;
      family = f;
      start = performance.now();
      if (still) return draw();
      rise();
      timer = window.setInterval(tick, 150);
    });
    return () => {
      cancelAnimationFrame(raf);
      raf = -1;
      window.clearInterval(timer);
      resize.disconnect();
      view.disconnect();
    };
  }, [city, stageRef]);

  if (!show) return null;
  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`${mine ? "Your" : "A sample"} ${year} with AI as a city skyline. Taller buildings are busier weeks. ${formatInt(show.days)} active days.`}
        className="absolute inset-0 size-full"
      />
      <p className="absolute inset-x-0 bottom-3 text-center text-sm text-ink-soft">
        {mine ? "This is your city. " : "Sample city. "}
        {show.mode === "months" ? "Every building is a week." : "Every building is a day."}
      </p>
    </>
  );
}

/**
 * The hero: words in the sky, the city below them. `stage` is the empty space
 * under the words, and the skyline is sized to it, so they never collide.
 */
export function CityHero({ year, children }: { year: number; children: ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null);
  return (
    <div className="relative isolate overflow-hidden" data-cursor="City planner">
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(160deg,#eaf3ff,#f5efff_50%,#fdeff7)]">
        <Suspense>
          <Scene year={year} stageRef={stageRef} />
        </Suspense>
        <div className="pointer-events-none absolute inset-0 dots" />
      </div>
      {children}
      <div ref={stageRef} aria-hidden className="h-64 sm:h-[clamp(18rem,43svh,30rem)]" />
    </div>
  );
}
