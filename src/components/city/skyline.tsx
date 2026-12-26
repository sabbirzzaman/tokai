"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { buildCity } from "@/lib/city/city";
import { drawCity, drawPick, drawWeather, layout, lotAt, RISE, type Scene } from "@/lib/city/draw";
import { describeLot, lotStory, type LotStory } from "@/lib/city/lot";
import { canvasFont } from "@/lib/countdown/render";
import { buildShow, type Show } from "@/lib/countdown/show";
import { dayKey, parseDay, weekdayIndex, WEEKDAYS_SHORT } from "@/lib/dates";
import { formatInt } from "@/lib/format";
import { formatUsd } from "@/lib/pricing";
import type { DayRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The numbers of the building being looked at. */
function Readout({
  story,
  busiest,
  weekly,
}: {
  story: LotStory;
  busiest: boolean;
  weekly: boolean;
}) {
  const most = Math.max(1, ...story.days.map((d) => d.prompts));
  const today = dayKey(new Date());
  return (
    <div className="border-l-2 border-neon pl-5 lg:w-76">
      <p className="text-sm text-ink-soft">
        {busiest ? `Busiest ${weekly ? "week" : "day"}` : weekly ? "Week of" : "Day"}
      </p>
      <p className="text-2xl font-semibold squeeze sm:text-3xl">{story.title}</p>
      <p className="mt-1 min-h-11 leading-snug text-ink-soft tabular-nums">
        {story.prompts === 0 ? (
          "No prompts. A quiet one."
        ) : (
          <>
            <span className="font-semibold text-ink">{formatInt(story.prompts)}</span> prompts
            {story.dollars !== null && (
              <>
                , <span className="font-semibold text-ink">{formatUsd(story.dollars)}</span> at API
                prices
                {story.unpricedDays > 0 &&
                  ` without ${formatInt(story.unpricedDays)} ${story.unpricedDays === 1 ? "day" : "days"} that lost token counts`}
              </>
            )}
          </>
        )}
      </p>
      {weekly && (
        <ul className="mt-3 flex h-20 items-end gap-1.5" aria-hidden>
          {story.days.map((x) => (
            <li
              key={x.d}
              className="flex h-full w-7 flex-col items-center justify-end text-[11px] text-ink-soft tabular-nums"
            >
              {x.prompts > 0 && <span className="text-ink">{formatInt(x.prompts)}</span>}
              <span
                className={cn("w-full rounded-t-[3px]", x.prompts ? "bg-neon" : "bg-line")}
                style={{ height: x.prompts ? `${Math.max(6, (x.prompts / most) * 58)}%` : 2 }}
              />
              <span className={cn("mt-1", x.d > today && "opacity-50")}>
                {WEEKDAYS_SHORT[weekdayIndex(parseDay(x.d))][0]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Someone's year as a skyline they can look into. Pointing at a building, or
 * tapping it, or moving with the arrow keys, shows the week it stands for.
 */
export function Skyline({
  records,
  year,
  title,
  as: Heading = "h1",
  children,
  className,
}: {
  records: DayRecord[];
  year: number;
  title: string;
  as?: "h1" | "h2";
  children?: ReactNode;
  className?: string;
}) {
  const data = useMemo(() => {
    const show = buildShow(records, year);
    if (!show) return null;
    const city = buildCity(show);
    // Buildings that haven't been lived in yet can't be picked.
    const today = dayKey(new Date());
    const start = parseDay(show.start);
    const day = Math.round((parseDay(today).getTime() - start.getTime()) / 86_400_000);
    const last = Math.max(
      0,
      city.lots.findLastIndex((lot) => lot.from <= day),
    );
    const busiest = city.lots.reduce(
      (best, lot, i) => (lot.height > city.lots[best].height ? i : best),
      0,
    );
    return { show, city, last, busiest };
  }, [records, year]);
  if (!data) return null;
  return (
    <Scenery
      // A new city starts with nothing picked.
      key={`${year}-${data.show.mode}`}
      {...data}
      records={records}
      title={title}
      Heading={Heading}
      className={className}
    >
      {children}
    </Scenery>
  );
}

function Scenery({
  show,
  city,
  last,
  busiest,
  records,
  title,
  Heading,
  children,
  className,
}: {
  show: Show;
  city: ReturnType<typeof buildCity>;
  last: number;
  busiest: number;
  records: DayRecord[];
  title: string;
  Heading: "h1" | "h2";
  children?: ReactNode;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const picked = hovered ?? pinned;
  const shown = Math.min(picked ?? busiest, last);
  const story = useMemo(() => lotStory(records, show, city, shown), [records, show, city, shown]);
  const weekly = show.mode === "months";

  // What the drawing loop reads, so picking a building doesn't restart it.
  const live = useRef({ picked, lit: 0, amount: 0, repaint: () => {} });
  useEffect(() => {
    live.current.picked = picked;
    live.current.repaint();
  }, [picked]);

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
        year: show.year,
        t: still ? RISE : (time - start) / 1000,
        inside: null,
        family,
      };
      if (now.picked !== null) now.lit = now.picked;
      const goal = now.picked === null ? 0 : 1;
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
      scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4e6 / (w * h)));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      again();
    });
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
  }, [city, show.year]);

  const at = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const frame = canvasRef.current?.parentElement;
    const place = layout(box.width, frame?.clientHeight ?? 0, box.height, city.lots.length);
    return Math.min(last, lotAt(place, box.width, e.clientX - box.left, city.lots.length));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const from = pinned ?? busiest;
    const moves: Record<string, number | null> = {
      ArrowLeft: from - 1,
      ArrowDown: from - 1,
      ArrowRight: from + 1,
      ArrowUp: from + 1,
      PageDown: from - 4,
      PageUp: from + 4,
      Home: 0,
      End: last,
      Escape: null,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    const to = moves[e.key];
    setHovered(null);
    setPinned(to === null ? null : Math.max(0, Math.min(last, to)));
  };

  return (
    <section
      aria-label={title}
      className={cn("relative isolate overflow-hidden bg-night", className)}
    >
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 -z-10 size-full" />
      <div className="mx-auto grid w-full max-w-6xl gap-x-10 gap-y-6 px-5 pt-8 sm:px-8 sm:pt-12 lg:grid-cols-[1fr_auto]">
        <div>
          <Heading className="text-[clamp(2.5rem,6vw,4.25rem)] leading-[0.98] font-bold squeeze">
            {title}
          </Heading>
          <p className="mt-3 text-lg text-ink-soft">
            {formatInt(show.days)} active {show.days === 1 ? "day" : "days"} and{" "}
            {formatInt(show.prompts)} prompts
          </p>
          {children && <div className="mt-6 flex flex-wrap gap-3">{children}</div>}
        </div>
        <Readout story={story} busiest={shown === busiest} weekly={weekly} />
      </div>
      <div
        ref={stageRef}
        role="slider"
        tabIndex={0}
        aria-label={weekly ? `The weeks of ${show.year}` : "The last 12 weeks, day by day"}
        aria-valuemin={1}
        aria-valuemax={last + 1}
        aria-valuenow={shown + 1}
        aria-valuetext={describeLot(story)}
        data-cursor-off
        onKeyDown={onKeyDown}
        onPointerMove={(e) => (e.pointerType === "mouse" ? setHovered(at(e)) : setPinned(at(e)))}
        onPointerDown={(e) => {
          const i = at(e);
          setPinned((was) => (was === i && e.pointerType === "mouse" ? null : i));
        }}
        onPointerLeave={() => setHovered(null)}
        className="mt-10 h-60 touch-pan-y [-webkit-tap-highlight-color:transparent] focus-visible:-outline-offset-4 sm:h-76"
      />
      <p className="pointer-events-none absolute inset-x-0 bottom-3 px-5 text-center text-sm text-ink-soft">
        Every building is a {weekly ? "week" : "day"}.{" "}
        <span className="pointer-coarse:hidden">Point at one to look inside.</span>
        <span className="hidden pointer-coarse:inline">Tap one to look inside.</span>
      </p>
    </section>
  );
}
