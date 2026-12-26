"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useState, type KeyboardEvent, type ReactNode } from "react";
import { Tally } from "@/components/tally";
import { Button } from "@/components/ui/button";
import { formatDay, formatHour } from "@/lib/dates";
import { formatInt, formatPct } from "@/lib/format";
import { formatUsd } from "@/lib/pricing";
import type { PeriodStats } from "@/lib/stats";
import { TOOLS } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { planVerdict } from "@/lib/value";

type Slide = { bg: string; fg: "light" | "dark"; body: ReactNode };

/** Giant number sized to its length so "20" and "14,320" both fill the card. */
function Big({ children, className }: { children: string; className?: string }) {
  const size =
    children.length <= 2
      ? "text-[44cqw]"
      : children.length <= 4
        ? "text-[34cqw]"
        : children.length <= 6
          ? "text-[27cqw]"
          : "text-[21cqw]";
  return (
    <p className={cn(size, "leading-[0.8] font-extrabold num tracking-[-0.04em]", className)}>
      {children}
    </p>
  );
}

function Lead({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11cqw] leading-[1.02] font-bold tracking-[-0.03em] squeeze text-balance">
      {children}
    </p>
  );
}

function buildSlides(s: PeriodStats, plan: number | null, onShare: () => void): Slide[] {
  const noun = { week: "week", month: "month", year: "year" }[s.range.period];
  const slides: Slide[] = [
    {
      bg: "#3D2BFF",
      fg: "light",
      body: (
        <>
          <p className="text-[4.6cqw] opacity-75">{s.range.title}</p>
          <p className="mt-3 text-[20cqw] leading-[0.88] font-extrabold tracking-[-0.045em] squeeze">
            Your {noun} with AI.
          </p>
          <p className="mt-[6cqw] text-[4.6cqw] opacity-75">
            Tap or press the right arrow to continue.
          </p>
        </>
      ),
    },
    {
      bg: "#191541",
      fg: "light",
      body: (
        <>
          <Lead>You showed up on</Lead>
          <Big className="mt-[4cqw] text-sun">{String(s.activeDays)}</Big>
          <Lead>of {s.elapsed} days.</Lead>
          {s.marks.length > 0 && s.marks.length <= 62 && (
            <Tally
              animate
              className="mt-[7cqw] gap-x-3"
              groupClassName="h-10 w-9"
              marks={s.marks.map((m) => ({
                color: m.tool === "claude-code" ? "#8F80FF" : TOOLS[m.tool].color,
              }))}
              label={`${s.activeDays} active days`}
            />
          )}
        </>
      ),
    },
    {
      bg: "#FF4D8D",
      fg: "dark",
      body: (
        <>
          <Lead>You sent</Lead>
          <Big className="mt-[4cqw]">{formatInt(s.prompts)}</Big>
          <Lead>prompts.</Lead>
          {s.busiestDay && (
            <p className="mt-[7cqw] max-w-sm text-[5.2cqw] leading-snug">
              The busiest day was {formatDay(s.busiestDay.d)}, with{" "}
              {formatInt(s.busiestDay.prompts)}.
            </p>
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
    slides.push({
      bg: "#191541",
      fg: "light",
      body: (
        <>
          <Lead>At API prices, your coding agent would have cost</Lead>
          <Big className="mt-[4cqw] text-mint">{formatUsd(s.value.dollars)}</Big>
          <p className="mt-[7cqw] max-w-sm text-[5.6cqw] leading-snug">
            {!verdict
              ? plan === 0
                ? "That's what you paid, give or take, on pay-as-you-go."
                : "Pick your plan on the dashboard to see if it paid off."
              : verdict.better === "plan"
                ? `Your ${formatUsd(plan!)} plan gave you ${multiple} its price. Worth it.`
                : `Your ${formatUsd(plan!)} plan cost more than that. Paying per use would have saved ${formatUsd(verdict.planCost - s.value.dollars)}.`}
          </p>
        </>
      ),
    });
  }

  if (s.hours && s.peakHour !== null) {
    const max = Math.max(...s.hours);
    slides.push({
      bg: "#FFC83D",
      fg: "dark",
      body: (
        <>
          <Lead>Prime time:</Lead>
          <Big className="mt-[4cqw]">{formatHour(s.peakHour)}</Big>
          <div className="mt-[8cqw] flex h-[22cqw] items-end gap-1" aria-hidden>
            {s.hours.map((n, h) => (
              <span
                key={h}
                className={cn(
                  "flex-1 rounded-[4px]",
                  h === s.peakHour ? "bg-night" : "bg-night/25",
                )}
                style={{ height: `${Math.max(4, (n / max) * 100)}%` }}
              />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-sm opacity-70" aria-hidden>
            <span>12 am</span>
            <span>12 pm</span>
            <span>11 pm</span>
          </div>
        </>
      ),
    });
  }

  // Year recap: the biggest month and where the prompts went.
  if (s.range.period === "year") {
    const months = s.buckets.filter((b) => !b.future && b.total > 0);
    if (months.length >= 2) {
      const best = months.reduce((a, b) => (b.total > a.total ? b : a));
      const max = Math.max(...s.buckets.map((b) => b.total), 1);
      slides.push({
        bg: "#FF4D8D",
        fg: "dark",
        body: (
          <>
            <Lead>Your biggest month was</Lead>
            <p className="mt-[3cqw] text-[19cqw] leading-[0.86] font-extrabold tracking-[-0.045em] squeeze">
              {best.long.split(" ")[0]}
            </p>
            <p className="mt-[3cqw] text-[5.4cqw]">{formatInt(best.total)} prompts.</p>
            <div className="mt-[7cqw] flex h-[24cqw] items-end gap-1.5" aria-hidden>
              {s.buckets.map((b) => (
                <span
                  key={b.key}
                  className={cn("flex-1 rounded-[4px]", b === best ? "bg-night" : "bg-night/25")}
                  style={{ height: `${Math.max(3, (b.total / max) * 100)}%` }}
                />
              ))}
            </div>
          </>
        ),
      });
    }

    const top = s.projects.slice(0, 3);
    if (top.length) {
      slides.push({
        bg: "#FFFFFF",
        fg: "dark",
        body: (
          <>
            <Lead>Where your prompts went</Lead>
            <ol className="mt-[7cqw] space-y-[4cqw]">
              {top.map((p, i) => (
                <li key={p.name} className="flex items-baseline gap-4">
                  <span className="text-[9cqw] leading-none font-extrabold num text-ultra">
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[6cqw] leading-tight font-bold">
                      {p.name}
                    </span>
                    <span className="text-[4.4cqw] opacity-70">
                      {formatInt(p.prompts)} prompts in {TOOLS[p.tool].name}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-[7cqw] text-[4.2cqw] opacity-60">
              Only you see these names. Share cards never include them.
            </p>
          </>
        ),
      });
    }
  }

  if (s.split.length) {
    const top = s.split[0];
    slides.push({
      bg: "#F4F5F9",
      fg: "dark",
      body: (
        <>
          <Lead>
            {s.split.length === 1
              ? `All of it went to ${TOOLS[top.tool].name}.`
              : `${TOOLS[top.tool].name} got ${formatPct(top.share)} of your prompts.`}
          </Lead>
          <ul className="mt-[7cqw] space-y-5">
            {s.split.map((x) => (
              <li key={x.tool}>
                <div className="flex items-baseline justify-between text-[4.6cqw] font-medium">
                  {TOOLS[x.tool].name}
                  <span className="text-3xl font-bold num">{formatPct(x.share)}</span>
                </div>
                <div className="mt-2 h-4 rounded-full bg-wash">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${x.share * 100}%`, background: TOOLS[x.tool].color }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      ),
    });
  }

  // Only say someone took the day off when a later day proves the import covers it.
  const dec25 = s.dayTotals.findIndex((x) => x.d.endsWith("-12-25"));
  const dec25Prompts = s.dayTotals[dec25]?.total ?? 0;
  const seenAfter = s.dayTotals.slice(dec25 + 1).some((x) => x.total > 0);
  if (s.range.period === "year" && dec25 >= 0 && (dec25Prompts > 0 || seenAfter)) {
    slides.push({
      bg: "#FFC83D",
      fg: "dark",
      body: (
        <>
          <Lead>Did you take December 25 off?</Lead>
          <div className="mt-[4cqw]">
            <Big>{dec25Prompts > 0 ? "Nope" : "Yes"}</Big>
          </div>
          <p className="mt-[6cqw] max-w-sm text-[5.2cqw] leading-snug">
            {dec25Prompts > 0
              ? `${formatInt(dec25Prompts)} ${dec25Prompts === 1 ? "prompt" : "prompts"} that day.`
              : "Not a single prompt that day."}
          </p>
        </>
      ),
    });
  }

  if (s.archetype) {
    slides.push({
      bg: "#2BD99F",
      fg: "dark",
      body: (
        <>
          <Lead>Your AI personality</Lead>
          <p className="mt-[4cqw] text-[18cqw] leading-[0.86] font-extrabold tracking-[-0.045em] squeeze">
            {s.archetype.name}
          </p>
          <p className="mt-[6cqw] max-w-sm text-[5.2cqw] leading-snug">{s.archetype.line}</p>
        </>
      ),
    });
  }

  slides.push({
    bg: "#3D2BFF",
    fg: "light",
    body: (
      <>
        <Lead>That&apos;s your {noun}.</Lead>
        <p className="mt-4 max-w-sm text-[5.2cqw] leading-snug opacity-80">
          Turn it into a card for your story or the group chat. It only has the numbers you just
          saw.
        </p>
        <Button variant="light" size="lg" className="mt-[7cqw] self-start" onClick={onShare}>
          Make my share card
        </Button>
      </>
    ),
  });

  return slides;
}

export function Story({
  stats,
  plan,
  open,
  onOpenChange,
  onShare,
}: {
  stats: PeriodStats;
  /** Monthly plan price, 0 for pay-per-use, null when not picked. */
  plan: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShare: () => void;
}) {
  const slides = buildSlides(stats, plan, onShare);
  const [index, setIndex] = useState(0);
  const last = slides.length - 1;
  const go = useCallback(
    (d: number) => setIndex((i) => Math.min(last, Math.max(0, i + d))),
    [last],
  );

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === " ") {
      e.preventDefault();
      go(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    }
  };

  const slide = slides[Math.min(index, last)];
  const light = slide.fg === "light";

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setIndex(0);
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-night/70 backdrop-blur-sm" />
        <DialogPrimitive.Popup
          aria-label={`Your ${stats.range.title} recap`}
          onKeyDown={onKey}
          className="fixed inset-0 z-50 flex items-stretch justify-center outline-none sm:items-center sm:p-6"
        >
          <div
            className={cn(
              "@container relative flex w-full flex-col overflow-hidden transition-colors duration-300 sm:aspect-[9/16] sm:h-[min(92vh,860px)] sm:w-auto sm:rounded-[32px]",
              light ? "text-white" : "text-night",
            )}
            style={{ background: slide.bg }}
          >
            <div className="flex gap-1.5 px-5 pt-5" aria-hidden>
              {slides.map((_, i) => (
                <span
                  key={i}
                  className={cn("h-1 flex-1 rounded-full", light ? "bg-white/25" : "bg-night/15")}
                >
                  <span
                    className={cn(
                      "block h-full rounded-full transition-[width] duration-300",
                      light ? "bg-white" : "bg-night",
                    )}
                    style={{ width: i <= index ? "100%" : "0%" }}
                  />
                </span>
              ))}
            </div>
            <div className="flex items-center justify-between px-5 pt-3">
              <span className="text-sm opacity-70">
                {index + 1} of {slides.length}
              </span>
              <DialogPrimitive.Close
                className={cn(
                  "grid size-11 place-items-center rounded-full",
                  light ? "hover:bg-white/15" : "hover:bg-night/10",
                )}
              >
                <X className="size-5" aria-hidden />
                <span className="sr-only">Close recap</span>
              </DialogPrimitive.Close>
            </div>

            <div className="relative flex-1">
              {/* Tap zones: left half goes back, right half goes forward. */}
              <button
                type="button"
                className="absolute inset-y-0 left-0 z-0 w-1/3 cursor-w-resize"
                aria-label="Previous"
                onClick={() => go(-1)}
                tabIndex={-1}
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 z-0 w-2/3 cursor-e-resize"
                aria-label="Next"
                onClick={() => go(1)}
                tabIndex={-1}
              />
              <div
                key={index}
                className="story-in pointer-events-none relative z-10 flex h-full flex-col justify-center overflow-hidden px-[7cqw] pb-6 [&_button]:pointer-events-auto"
                aria-live="polite"
              >
                {slide.body}
              </div>
            </div>

            <div className="flex justify-between px-5 pb-5">
              <button
                type="button"
                onClick={() => go(-1)}
                disabled={index === 0}
                className={cn(
                  "grid size-11 place-items-center rounded-full disabled:opacity-0",
                  light ? "bg-white/15" : "bg-night/10",
                )}
              >
                <ChevronLeft aria-hidden />
                <span className="sr-only">Previous slide</span>
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                disabled={index === last}
                className={cn(
                  "grid size-11 place-items-center rounded-full disabled:opacity-0",
                  light ? "bg-white/15" : "bg-night/10",
                )}
              >
                <ChevronRight aria-hidden />
                <span className="sr-only">Next slide</span>
              </button>
            </div>
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
