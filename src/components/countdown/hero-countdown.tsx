"use client";

import { Play } from "lucide-react";
import { Suspense, use, useCallback, useEffect, useMemo, useState } from "react";
import { browser } from "react-dom";
import { buildShow } from "@/lib/countdown/show";
import { sampleRecords } from "@/lib/sample";
import { COUNTDOWN_YEAR } from "@/lib/season";
import { Player } from "./player";

function Countdown() {
  use(browser("The sample countdown is drawn on a canvas."));
  const show = useMemo(() => {
    const s = buildShow(sampleRecords(), COUNTDOWN_YEAR);
    return s && { ...s, dollars: null, dollarDays: null };
  }, []);
  const [startAt, setStartAt] = useState<number | null>(null);
  const end = useCallback(() => setStartAt(null), []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setStartAt(Date.now()), 600);
    return () => window.clearTimeout(id);
  }, []);

  if (!show) return null;
  return (
    <>
      <Player show={show} startAt={startAt} onEnd={end} sample />
      {startAt === null && (
        <button
          type="button"
          onClick={() => setStartAt(Date.now())}
          className="absolute top-4 right-4 flex h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-medium text-white hover:bg-white/25"
        >
          <Play className="size-4 fill-current" aria-hidden /> Play
        </button>
      )}
    </>
  );
}

/** The sample countdown on the landing page. */
export function HeroCountdown() {
  return (
    <figure className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-[32px] bg-[#251C6B] shadow-[0_30px_60px_-30px_rgba(25,21,65,0.6)]">
      <Suspense>
        <Countdown />
      </Suspense>
      <figcaption className="absolute top-4 left-4 rounded-full bg-sun px-3 py-1.5 text-sm font-medium text-ink">
        Sample
      </figcaption>
    </figure>
  );
}
