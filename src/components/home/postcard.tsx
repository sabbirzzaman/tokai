"use client";

import { Suspense, use, useEffect, useRef } from "react";
import { browser } from "react-dom";
import { useCity } from "@/components/city/use-city";
import { drawCity, drawWeather, RISE, type Scene } from "@/lib/city/draw";
import { canvasFont } from "@/lib/countdown/render";
import { formatInt } from "@/lib/format";
import { formatUsd } from "@/lib/pricing";

function Picture({ year }: { year: number }) {
  use(browser("The postcard is drawn from this browser's saved stats."));
  const data = useCity(year);
  const city = data?.city;
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx || !city) return;
    let family = "sans-serif";
    let live = true;
    const draw = () => {
      if (!live) return;
      const { clientWidth: w, clientHeight: h } = canvas;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      ctx.scale(scale, scale);
      const scene: Scene = { w, h, stage: h * 0.62, city, year, t: RISE, inside: null, family };
      drawCity(ctx, scene);
      drawWeather(ctx, scene);
    };
    const resize = new ResizeObserver(draw);
    resize.observe(canvas);
    canvasFont().then((loaded) => {
      family = loaded;
      draw();
    });
    return () => {
      live = false;
      resize.disconnect();
    };
  }, [city, year]);

  if (!data) return null;
  const { show, mine } = data;
  return (
    <>
      <canvas ref={ref} aria-hidden className="absolute inset-0 size-full" />
      <figcaption className="absolute inset-x-0 top-0 flex justify-between gap-4 p-5 sm:p-7">
        <div>
          <p className="text-xl font-semibold sm:text-3xl">
            {mine ? "My" : "A sample"} {year} with AI
          </p>
          <p className="mt-1 text-sm text-ink-soft sm:text-base">
            {formatInt(show.days)} active days, {formatInt(show.prompts)} prompts
          </p>
        </div>
        {show.dollars !== null && (
          <p className="text-right text-sm text-ink-soft sm:text-base">
            <span className="block text-xl font-semibold text-neon sm:text-3xl">
              {formatUsd(show.dollars)}
            </span>
            at API prices
            {show.dollarDays !== null && <>, {formatInt(show.dollarDays)} days</>}
          </p>
        )}
      </figcaption>
    </>
  );
}

/** A still of the city with its numbers: the visitor's own once they have one. */
export function Postcard({ year }: { year: number }) {
  return (
    <figure className="relative aspect-4/5 w-full overflow-hidden border-8 border-[#f1f2ff] bg-night sm:aspect-3/2 sm:border-10">
      <Suspense>
        <Picture year={year} />
      </Suspense>
    </figure>
  );
}
