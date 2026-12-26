"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useCityCanvas } from "@/components/city/use-city-canvas";
import { Tube } from "@/components/neon-sign";
import { Button } from "@/components/ui/button";
import { lotOfDay, periodCity, type PeriodCity } from "@/lib/city/period";
import { formatDay, formatHour, parseDay } from "@/lib/dates";
import { formatInt, formatPct } from "@/lib/format";
import { formatUsd } from "@/lib/pricing";
import type { PeriodStats } from "@/lib/stats";
import { TOOL_IDS, TOOLS } from "@/lib/tools";
import type { DayRecord } from "@/lib/types";
import { cn } from "@/lib/utils";
import { planVerdict } from "@/lib/value";

/**
 * One slide: words in the sky, over the city. `picks` are the buildings the
 * words are about, which light up below.
 */
type Slide = { body: ReactNode; picks?: number[] };

const PINK = "#ff2b84";
const CYAN = "#18b9f0";
const AMBER = "#ff9a1f";
const MINT = "#12c98a";
const VIOLET = "#8f6bff";

/*
 * Sizes are in --u, a hundredth of the slide's width, or less on a short
 * screen, so the words always fit above the city.
 */
const u = (n: number) => `calc(${n} * var(--u))`;

/** The one thing to read on a slide, as a neon sign. */
function Neon({ children, color, size }: { children: string; color: string; size?: number }) {
  // Sized to its length, so "20" and "14,320" both fill the slide.
  const n = children.length;
  const fitted = size ?? (n <= 2 ? 44 : n <= 4 ? 36 : n <= 6 ? 28 : 21);
  return (
    <p className="font-tube leading-[1.05]" style={{ fontSize: u(fitted), color }}>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <Tube id="tube-slide" size={fitted * 0.11} color={color} />
      </svg>
      {/* The padding gives the light room, or a short word's glow is cut off square. */}
      <span className="-mx-[0.5em] block w-fit px-[0.5em] [filter:url(#tube-slide)]">
        {children}
      </span>
    </p>
  );
}

function Lead({ children }: { children: ReactNode }) {
  return (
    <p className="leading-[1.08] font-bold squeeze text-balance" style={{ fontSize: u(8.6) }}>
      {children}
    </p>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p
      className="max-w-[90%] leading-snug text-ink-soft"
      style={{ fontSize: u(5), marginTop: u(4) }}
    >
      {children}
    </p>
  );
}

/** Bars with one of them lit. */
function Bars({ values, lit, ends }: { values: number[]; lit: number; ends?: string[] }) {
  const max = Math.max(1, ...values);
  return (
    <div aria-hidden style={{ marginTop: u(6) }}>
      <div className="flex items-end gap-[3px]" style={{ height: u(22) }}>
        {values.map((n, i) => (
          <span
            key={i}
            className={cn("flex-1 rounded-t-[3px]", i === lit ? "bg-neon" : "bg-[#454a7a]")}
            style={{ height: `${Math.max(3, (n / max) * 100)}%` }}
          />
        ))}
      </div>
      {ends && (
        <div className="mt-2 flex justify-between text-sm text-ink-soft">
          {ends.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function buildSlides(
  s: PeriodStats,
  place: PeriodCity,
  plan: number | null,
  sample: boolean,
  onShare: () => void,
): Slide[] {
  const { period } = s.range;
  const name = period === "week" ? "week" : s.range.title.split(" ")[0];
  const slides: Slide[] = [
    {
      body: (
        <>
          <Lead>{sample ? "A sample" : "Your"}</Lead>
          <Neon color={PINK} size={name.length > 7 ? 18 : 28}>
            {name}
          </Neon>
          <Lead>with AI.</Lead>
          <Note>
            {period === "week" && `${s.range.title}. `}
            Tap or press the right arrow.
          </Note>
        </>
      ),
    },
    {
      body: (
        <>
          <Lead>You showed up on</Lead>
          <Neon color={CYAN}>{String(s.activeDays)}</Neon>
          <Lead>of {s.elapsed} days.</Lead>
          <Note>
            {s.streak.longestInPeriod > 1 && `${s.streak.longestInPeriod} of them in a row. `}
            {place.city.lots[0].to > 1
              ? "Every building below is a week."
              : "Every building below is a day."}
          </Note>
        </>
      ),
    },
    {
      picks: s.busiestDay ? lotOfDay(place, s.busiestDay.d) : [],
      body: (
        <>
          <Lead>You sent</Lead>
          <Neon color={PINK}>{formatInt(s.prompts)}</Neon>
          <Lead>{s.prompts === 1 ? "prompt." : "prompts."}</Lead>
          {s.busiestDay && (
            <Note>
              The busiest day was {formatDay(s.busiestDay.d)}, with{" "}
              {formatInt(s.busiestDay.prompts)}.
            </Note>
          )}
        </>
      ),
    },
  ];

  if (s.value.dollars >= 1) {
    const verdict = planVerdict(s.value, plan);
    const multiple = verdict
      ? verdict.multiple >= 10
        ? `${Math.round(verdict.multiple)}×`
        : `${verdict.multiple.toFixed(1)}×`
      : "";
    const covered = s.value.coveredDays;
    slides.push({
      body: (
        <>
          <Lead>At API prices, your coding agent would have cost</Lead>
          <Neon color={MINT}>{formatUsd(s.value.dollars)}</Neon>
          <Note>
            {!verdict
              ? plan === 0
                ? "That's what you paid, give or take, on pay-as-you-go."
                : "Pick your plan on the stats page to see if it paid off."
              : verdict.better === "plan"
                ? `That's ${multiple} what your ${formatUsd(plan!)} plan cost. Worth it.`
                : `Your ${formatUsd(plan!)} plan cost more than that. Paying per use would have saved ${formatUsd(verdict.planCost - s.value.dollars)}.`}
            {covered !== null &&
              ` Counted over the ${formatInt(covered)} ${covered === 1 ? "day" : "days"} with full token counts.`}
          </Note>
        </>
      ),
    });
  }

  if (s.hours && s.peakHour !== null) {
    slides.push({
      body: (
        <>
          <Lead>Your prime time is</Lead>
          <Neon color={AMBER}>{formatHour(s.peakHour)}</Neon>
          <Bars values={s.hours} lit={s.peakHour} ends={["12 am", "12 pm", "11 pm"]} />
        </>
      ),
    });
  }

  // Year recap: the biggest month and where the prompts went.
  if (period === "year") {
    const months = s.buckets.filter((b) => !b.future && b.total > 0);
    if (months.length >= 2) {
      const best = months.reduce((a, b) => (b.total > a.total ? b : a));
      const month = parseDay(best.key).getMonth();
      const start = parseDay(place.start);
      const inMonth = place.city.lots.flatMap((lot, i) => {
        // A week belongs to the month its middle day is in.
        const middle = new Date(start);
        middle.setDate(start.getDate() + Math.floor((lot.from + lot.to - 1) / 2));
        return middle.getMonth() === month ? [i] : [];
      });
      slides.push({
        picks: inMonth,
        body: (
          <>
            <Lead>Your biggest month was</Lead>
            <Neon color={VIOLET} size={best.long.split(" ")[0].length > 6 ? 17 : 26}>
              {best.long.split(" ")[0]}
            </Neon>
            <Note>{formatInt(best.total)} prompts. It&apos;s lit up below.</Note>
          </>
        ),
      });
    }

    const top = s.projects.slice(0, 3);
    if (top.length) {
      slides.push({
        body: (
          <>
            <Lead>You worked most on</Lead>
            <ol
              className="flex flex-col [@media(height<32rem)]:flex-row [@media(height<32rem)]:gap-10!"
              style={{ gap: u(3.5), marginTop: u(6) }}
            >
              {top.map((p, i) => (
                <li key={`${p.tool}-${p.name}`} className="flex items-baseline gap-4">
                  <span className="w-[0.7em] font-bold num text-neon" style={{ fontSize: u(8) }}>
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span
                      className="block truncate leading-tight font-bold"
                      style={{ fontSize: u(6) }}
                    >
                      {p.name}
                    </span>
                    <span className="text-ink-soft" style={{ fontSize: u(4.2) }}>
                      {formatInt(p.prompts)} prompts in {TOOLS[p.tool].name}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
            <Note>Only you see these names.</Note>
          </>
        ),
      });
    }
  }

  if (s.split.length) {
    const top = s.split[0];
    const shares = [...s.split].sort((a, b) => TOOL_IDS.indexOf(a.tool) - TOOL_IDS.indexOf(b.tool));
    slides.push({
      body: (
        <>
          <Lead>{s.split.length === 1 ? "All of it went to" : "Your favorite was"}</Lead>
          <Neon color={CYAN} size={TOOLS[top.tool].name.length > 8 ? 14.5 : 21}>
            {TOOLS[top.tool].name}
          </Neon>
          {s.split.length > 1 && (
            <div style={{ marginTop: u(6), fontSize: u(4.8) }}>
              <div aria-hidden className="flex gap-[2px]" style={{ height: u(3.4) }}>
                {shares.map((x) => (
                  <span
                    key={x.tool}
                    style={{ flexGrow: x.share, background: TOOLS[x.tool].color }}
                  />
                ))}
              </div>
              <ul className="mt-[1em] space-y-[0.35em]">
                {shares.map((x) => (
                  <li key={x.tool} className="flex items-center gap-[0.6em]">
                    <span
                      aria-hidden
                      className="size-[0.7em]"
                      style={{ background: TOOLS[x.tool].color }}
                    />
                    <span className="flex-1">{TOOLS[x.tool].name}</span>
                    <span className="font-bold num">{formatPct(x.share)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ),
    });
  }

  // Only say someone took the day off when a later day proves the import covers it.
  const dec25 = s.dayTotals.findIndex((x) => x.d.endsWith("-12-25"));
  const dec25Prompts = s.dayTotals[dec25]?.total ?? 0;
  const seenAfter = s.dayTotals.slice(dec25 + 1).some((x) => x.total > 0);
  if (period === "year" && dec25 >= 0 && (dec25Prompts > 0 || seenAfter)) {
    slides.push({
      picks: lotOfDay(place, s.dayTotals[dec25].d),
      body: (
        <>
          <Lead>Did you take December 25 off?</Lead>
          <Neon color={AMBER}>{dec25Prompts > 0 ? "Nope" : "Yes"}</Neon>
          <Note>
            {dec25Prompts > 0
              ? `${formatInt(dec25Prompts)} ${dec25Prompts === 1 ? "prompt" : "prompts"} that day.`
              : "Not a single prompt that day."}
          </Note>
        </>
      ),
    });
  }

  if (s.archetype) {
    slides.push({
      body: (
        <>
          <Lead>Your AI personality</Lead>
          <div style={{ marginTop: u(2) }}>
            <Neon color={VIOLET} size={18}>
              {s.archetype.name}
            </Neon>
          </div>
          <Note>{s.archetype.line}</Note>
        </>
      ),
    });
  }

  slides.push({
    body: (
      <>
        <Lead>That&apos;s your {name}.</Lead>
        <Note>
          Put your city on a card for your story or the group chat. It only has numbers you just
          saw.
        </Note>
        <div style={{ marginTop: u(7) }}>
          <Button size="lg" onClick={onShare}>
            Make my share card
          </Button>
        </div>
      </>
    ),
  });
  return slides;
}

function Slides({
  stats,
  records,
  plan,
  sample,
  onShare,
}: {
  stats: PeriodStats;
  records: DayRecord[];
  plan: number | null;
  sample: boolean;
  onShare: () => void;
}) {
  const place = useMemo(() => periodCity(stats, records), [stats, records]);
  const slides = buildSlides(stats, place, plan, sample, onShare);
  const [index, setIndex] = useState(0);
  const last = slides.length - 1;
  const at = Math.min(index, last);
  const go = useCallback(
    (d: number) => setIndex((i) => Math.min(last, Math.max(0, i + d))),
    [last],
  );
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  useCityCanvas({
    canvas: canvasRef,
    stage: stageRef,
    city: place.city,
    year: place.year,
    sign: place.sign,
    picks: slides[at].picks ?? [],
  });

  const onKey = (e: KeyboardEvent) => {
    // On the last slide, Space presses the button it's on.
    if (e.key === "ArrowRight" || (e.key === " " && at < last)) {
      e.preventDefault();
      go(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    }
  };
  const control =
    "grid size-11 place-items-center rounded-[4px] hover:bg-white/12 disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div
      onKeyDown={onKey}
      className="relative isolate w-full overflow-hidden bg-night framed:aspect-9/16 framed:h-[min(92vh,860px)] framed:w-auto framed:rounded-[8px] framed:border framed:border-line"
    >
      <div className="absolute inset-0 -z-10">
        <canvas ref={canvasRef} aria-hidden className="size-full" />
      </div>
      <div className="[container-type:size] absolute inset-0">
        <div className="flex h-full flex-col [--u:min(1cqw,max(2.2px,calc((100cqh-80px)*0.0065)))]">
          <div className="flex gap-1 px-5 pt-5" aria-hidden>
            {slides.map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1 flex-1 transition-colors duration-300",
                  i <= at ? "bg-neon" : "bg-white/20",
                )}
              />
            ))}
          </div>
          <div className="relative z-20 flex items-center gap-1 px-3 pt-2">
            <button type="button" onClick={() => go(-1)} disabled={at === 0} className={control}>
              <ChevronLeft aria-hidden />
              <span className="sr-only">Previous slide</span>
            </button>
            <span className="text-sm text-ink-soft tabular-nums">
              {at + 1} of {slides.length}
            </span>
            <button type="button" onClick={() => go(1)} disabled={at === last} className={control}>
              <ChevronRight aria-hidden />
              <span className="sr-only">Next slide</span>
            </button>
            {sample && (
              <span className="ml-2 rounded-[4px] bg-sun px-2 py-0.5 text-xs font-semibold text-night">
                Sample data
              </span>
            )}
            <DialogPrimitive.Close className={cn(control, "ml-auto")}>
              <X className="size-5" aria-hidden />
              <span className="sr-only">Close recap</span>
            </DialogPrimitive.Close>
          </div>
          <div
            key={at}
            className="story-in pointer-events-none relative z-10 flex min-h-0 flex-1 flex-col justify-center px-[7cqw] [&_button]:pointer-events-auto"
            aria-live="polite"
          >
            {slides[at].body}
          </div>
          <div ref={stageRef} aria-hidden className="h-[34%]" />
        </div>
      </div>
      {/* Tap zones: the left third goes back, the rest goes forward. */}
      <button
        type="button"
        className="absolute inset-y-0 left-0 w-1/3"
        aria-hidden
        onClick={() => go(-1)}
        tabIndex={-1}
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 w-2/3"
        aria-hidden
        onClick={() => go(1)}
        tabIndex={-1}
      />
    </div>
  );
}

/** The recap: a period told one slide at a time, over the city it built. */
export function Story({
  stats,
  records,
  plan,
  sample,
  open,
  onOpenChange,
  onShare,
}: {
  stats: PeriodStats;
  records: DayRecord[];
  /** Monthly plan price, 0 for pay-per-use, null when not picked. */
  plan: number | null;
  sample: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShare: () => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-night/85" />
        <DialogPrimitive.Popup
          aria-label={`${sample ? "Sample" : "Your"} ${stats.range.title} recap`}
          data-cursor-off
          className="fixed inset-0 z-50 flex items-stretch justify-center outline-none framed:items-center framed:p-6"
        >
          <Slides stats={stats} records={records} plan={plan} sample={sample} onShare={onShare} />
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
