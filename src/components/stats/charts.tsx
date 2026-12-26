"use client";

import { useState } from "react";
import { ToolAvatar } from "@/components/tool-avatar";
import {
  formatDay,
  formatHour,
  parseDay,
  weekdayIndex,
  WEEKDAYS,
  WEEKDAYS_SHORT,
} from "@/lib/dates";
import { formatInt, formatPct } from "@/lib/format";
import type { Bucket, PeriodStats } from "@/lib/stats";
import { TOOL_IDS, TOOLS, type ToolId } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { Empty } from "./panel";

function describe(b: Bucket) {
  const parts = Object.entries(b.byTool)
    .sort((x, y) => (y[1] ?? 0) - (x[1] ?? 0))
    .map(([t, n]) => `${TOOLS[t as ToolId].name} ${formatInt(n ?? 0)}`);
  return `${b.long}: ${b.total ? `${formatInt(b.total)} prompts` : "no prompts"}${parts.length ? ` (${parts.join(", ")})` : ""}`;
}

/** Prompts per day (or month in the year view), stacked by AI. */
export function ActivityChart({ stats }: { stats: PeriodStats }) {
  const { buckets } = stats;
  const max = Math.max(1, ...buckets.map((b) => b.total));
  const [active, setActive] = useState<number | null>(null);
  const shown = active !== null ? buckets[active] : null;
  const labelEvery = buckets.length > 20 ? 5 : 1;

  if (stats.prompts === 0) return <Empty>No prompts in this period.</Empty>;

  return (
    <div>
      <p className="min-h-6 text-sm text-ink-soft" aria-live="polite">
        {shown ? (
          <>
            <span className="font-semibold text-ink">{shown.long}</span>, {formatInt(shown.total)}{" "}
            prompts
          </>
        ) : (
          <>
            The tallest bar is <span className="font-semibold text-ink">{formatInt(max)}</span>{" "}
            prompts
          </>
        )}
      </p>
      <ul
        className="mt-3 flex h-52 items-end gap-[3px] sm:gap-1"
        aria-label="Prompts per day, stacked by AI"
        onMouseLeave={() => setActive(null)}
      >
        {buckets.map((b, i) => (
          <li
            key={b.key}
            tabIndex={0}
            aria-label={describe(b)}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            className="group relative flex h-full min-w-0 flex-1 flex-col justify-end rounded-[6px] outline-offset-2"
          >
            <div
              className={cn(
                "flex w-full flex-col-reverse gap-[2px] overflow-hidden rounded-t-[4px] transition-opacity",
                active !== null && active !== i && "opacity-40",
              )}
              style={{ height: `${(b.total / max) * 100}%` }}
            >
              {/* Always the same order, which the colors were checked in. */}
              {TOOL_IDS.map((tool) => {
                const n = b.byTool[tool] ?? 0;
                if (!n) return null;
                return (
                  <div key={tool} style={{ flex: `${n} 1 0`, background: TOOLS[tool].color }} />
                );
              })}
            </div>
            {b.total === 0 && (
              <div className={cn("h-0.5 w-full", b.future ? "bg-transparent" : "bg-line")} />
            )}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-[3px] sm:gap-1" aria-hidden>
        {buckets.map((b, i) => (
          <span
            key={b.key}
            className="min-w-0 flex-1 text-center text-[11px] text-ink-soft tabular-nums"
          >
            {i % labelEvery === 0 || i === buckets.length - 1 ? b.label : ""}
          </span>
        ))}
      </div>
      <Legend tools={stats.split.map((s) => s.tool)} />
    </div>
  );
}

export function Legend({ tools }: { tools: ToolId[] }) {
  // One AI needs no key: the panel next to it already names it.
  if (tools.length < 2) return null;
  return (
    <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-soft">
      {tools.map((t) => (
        <li key={t} className="flex items-center gap-2">
          <span
            aria-hidden
            className="size-2.5 rounded-[2px]"
            style={{ background: TOOLS[t].color }}
          />
          {TOOLS[t].name}
        </li>
      ))}
    </ul>
  );
}

/** Window light from quiet to busy. One hue, checked to read as steps. */
const LIGHT = ["#1d1d32", "#17506b", "#1f7ea3", "#27b0d6", "#7fefff"];

/** A window per day: dark when you didn't use AI, brighter the more you did. */
export function DayWindows({ stats }: { stats: PeriodStats }) {
  const [active, setActive] = useState<number | null>(null);
  const days = stats.dayTotals;
  const year = stats.range.period === "year";
  const month = stats.range.period === "month";
  const max = Math.max(1, ...days.map((d) => d.total));
  const lead = days.length ? weekdayIndex(parseDay(days[0].d)) : 0;
  const level = (n: number) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)));
  const shown = active === null ? null : days[active];

  return (
    <div>
      <div className={cn(year && "overflow-x-auto pb-1")}>
        {!year && (
          <div aria-hidden className="mb-1.5 grid grid-cols-7 gap-1.5 text-xs text-ink-soft">
            {WEEKDAYS_SHORT.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
        )}
        <div
          role="img"
          aria-label={`Active on ${stats.activeDays} of ${stats.elapsed} days in ${stats.range.title}`}
          onMouseLeave={() => setActive(null)}
          className={
            year
              ? "grid min-w-152 auto-cols-fr grid-flow-col grid-rows-7 gap-[2px]"
              : "grid grid-cols-7 gap-1.5"
          }
        >
          {(year || month) && Array.from({ length: lead }, (_, i) => <span key={`pad-${i}`} />)}
          {days.map((d, i) => {
            const lit = level(d.total);
            return (
              <span
                key={d.d}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "text-xs font-medium tabular-nums",
                  year ? "aspect-square rounded-[2px]" : "rounded-[3px] p-1.5",
                  month && "h-10",
                  stats.range.period === "week" && "h-20",
                  lit >= 3 ? "text-night" : lit ? "text-ink" : "text-ink-soft",
                  active === i && "outline-2 outline-ink",
                )}
                style={
                  d.future
                    ? { boxShadow: "inset 0 0 0 1px #2a2a44", opacity: 0.6 }
                    : { background: LIGHT[lit] }
                }
              >
                {!year && Number(d.d.slice(8))}
              </span>
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex min-h-5 flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-ink-soft">
        <p aria-hidden>
          {shown && (
            <>
              <span className="font-semibold text-ink">
                {shown.future ? "Still to come" : `${formatInt(shown.total)} prompts`}
              </span>{" "}
              {formatDay(shown.d)}
            </>
          )}
        </p>
        <p className="flex items-center gap-1 text-xs" aria-hidden>
          <span className="mr-1">Fewer prompts</span>
          {LIGHT.map((c) => (
            <span key={c} className="size-2.5 rounded-[2px]" style={{ background: c }} />
          ))}
          <span className="ml-1">More</span>
        </p>
      </div>
    </div>
  );
}

export function SplitBar({ stats }: { stats: PeriodStats }) {
  if (!stats.split.length) return <Empty>No AI activity yet.</Empty>;
  return (
    <div>
      <div className="flex h-4 gap-[2px] overflow-hidden rounded-[3px]" aria-hidden>
        {stats.split.map((s) => (
          <span key={s.tool} style={{ flexGrow: s.share, background: TOOLS[s.tool].color }} />
        ))}
      </div>
      <ul className="mt-5 space-y-3">
        {stats.split.map((s) => (
          <li key={s.tool} className="flex items-center gap-3">
            <ToolAvatar tool={s.tool} size="sm" />
            <span className="flex-1 font-medium">{TOOLS[s.tool].name}</span>
            <span className="text-sm text-ink-soft tabular-nums">{formatInt(s.prompts)}</span>
            <span className="w-12 text-right text-xl font-bold num">{formatPct(s.share)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HoursStrip({ stats }: { stats: PeriodStats }) {
  const { hours, peakHour } = stats;
  if (!hours) return <Empty>Your sources don&apos;t include times of day.</Empty>;
  const max = Math.max(1, ...hours);
  return (
    <div>
      <ul className="flex h-28 items-end gap-[3px]" aria-label="Prompts by hour of day">
        {hours.map((n, h) => (
          <li
            key={h}
            aria-label={`${formatHour(h)}: ${formatInt(n)} prompts`}
            className="flex h-full flex-1 flex-col justify-end"
          >
            <span
              className={cn(
                "block w-full rounded-t-[3px]",
                h === peakHour ? "bg-neon" : "bg-[#454a7a]",
              )}
              style={{ height: `${Math.max(3, (n / max) * 100)}%` }}
            />
          </li>
        ))}
      </ul>
      <div className="mt-2 grid grid-cols-4 text-[11px] text-ink-soft" aria-hidden>
        <span>12 am</span>
        <span>6 am</span>
        <span>12 pm</span>
        <span>6 pm</span>
      </div>
    </div>
  );
}

export function WeekdayBars({ stats }: { stats: PeriodStats }) {
  const max = Math.max(1, ...stats.weekdays);
  const top = stats.weekdays.indexOf(Math.max(...stats.weekdays));
  return (
    <ul className="space-y-2" aria-label="Prompts by day of the week">
      {stats.weekdays.map((n, i) => (
        <li
          key={i}
          className="flex items-center gap-3"
          aria-label={`${WEEKDAYS[i]}: ${formatInt(n)} prompts`}
        >
          <span className="w-9 text-sm text-ink-soft" aria-hidden>
            {WEEKDAYS_SHORT[i]}
          </span>
          <span className="h-3 flex-1 bg-paper" aria-hidden>
            <span
              className={cn(
                "block h-full rounded-r-[3px]",
                i === top && n > 0 ? "bg-neon" : "bg-[#454a7a]",
              )}
              style={{ width: `${(n / max) * 100}%` }}
            />
          </span>
          <span className="w-12 text-right text-sm tabular-nums" aria-hidden>
            {formatInt(n)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function TopProjects({ stats, hidden }: { stats: PeriodStats; hidden: boolean }) {
  if (!stats.projects.length) return <Empty>No projects or chats in this period.</Empty>;
  const max = stats.projects[0].prompts;
  return (
    <ol className="space-y-1">
      {stats.projects.map((p, i) => (
        <li
          key={`${p.tool}-${p.name}`}
          className="relative flex items-center gap-3 overflow-hidden rounded-[4px] px-3 py-2.5"
        >
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 rounded-[4px] bg-wash"
            style={{ width: `${(p.prompts / max) * 100}%` }}
          />
          <ToolAvatar tool={p.tool} size="sm" className="relative" />
          <span
            className={cn(
              "relative min-w-0 flex-1 truncate font-medium",
              hidden && "blur-[5px] select-none",
            )}
          >
            {hidden ? `Project ${i + 1}` : p.name}
          </span>
          <span className="relative text-sm tabular-nums">{formatInt(p.prompts)}</span>
        </li>
      ))}
    </ol>
  );
}

export function Models({ stats }: { stats: PeriodStats }) {
  if (!stats.models.length) return <Empty>No model data in this period.</Empty>;
  const total = stats.models.reduce((s, m) => s + m.replies, 0);
  return (
    <ul className="space-y-3">
      {stats.models.map((m) => (
        <li key={m.name} className="flex items-baseline gap-3">
          <span className="min-w-0 flex-1 truncate font-medium">{m.name}</span>
          <span className="text-xl font-bold num">{formatPct(m.replies / total)}</span>
        </li>
      ))}
    </ul>
  );
}
