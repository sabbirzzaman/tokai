"use client";

import dynamic from "next/dynamic";
import { Suspense, use, useEffect, useMemo, useRef, useState } from "react";
import { browser } from "react-dom";
import { useCity } from "@/components/city/use-city";
import { Button } from "@/components/ui/button";
import { drawCity, drawWeather, RISE, type Scene } from "@/lib/city/draw";
import { canvasFont } from "@/lib/fonts";
import { formatInt } from "@/lib/format";
import { formatUsd } from "@/lib/pricing";
import { computeStats } from "@/lib/stats";
import { usePlan, useTokAi } from "@/lib/store";

const ShareSheet = dynamic(() =>
  import("@/components/stats/share-sheet").then((m) => m.ShareSheet),
);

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
      const { clientWidth: w, clientHeight: h } = canvas;
      // Nothing to draw on while the page is hidden.
      if (!live || !w || !h) return;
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

/** The share card for the year on the postcard, once it's the visitor's own. */
function MakeCard({ year }: { year: number }) {
  use(browser("Only shown when this browser has saved stats."));
  const { own } = useTokAi();
  const plan = usePlan();
  const [open, setOpen] = useState(false);
  const stats = useMemo(
    () => (own.length ? computeStats(own, "year", year - new Date().getFullYear()) : null),
    [own, year],
  );
  if (!stats?.prompts) return null;
  return (
    <>
      <Button className="mt-6" onClick={() => setOpen(true)}>
        Make my share card
      </Button>
      {open && (
        <ShareSheet
          stats={stats}
          records={own}
          sample={false}
          plan={plan}
          open
          onOpenChange={setOpen}
        />
      )}
    </>
  );
}

/** A still of the city with its numbers: the visitor's own once they have one. */
export function Postcard({ year }: { year: number }) {
  return (
    <div>
      <figure className="relative aspect-4/5 w-full overflow-hidden border-8 border-[#f1f2ff] bg-night sm:aspect-3/2 sm:border-10">
        <Suspense>
          <Picture year={year} />
        </Suspense>
      </figure>
      <Suspense>
        <MakeCard year={year} />
      </Suspense>
    </div>
  );
}
