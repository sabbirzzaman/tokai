"use client";

import {
  ChevronLeft,
  ChevronRight,
  Database,
  Eye,
  EyeOff,
  Play,
  Plus,
  Share2,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { browser } from "react-dom";
import { GateArt } from "@/components/city/gate-art";
import { Skyline } from "@/components/city/skyline";
import { DemoLabel } from "@/components/demo-label";
import { Logo } from "@/components/logo";
import { SampleButton } from "@/components/sample-button";
import { ToolAvatar } from "@/components/tool-avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { cityYear } from "@/lib/city/city";
import { formatDay, type Period } from "@/lib/dates";
import { formatCompact, formatInt, formatPct } from "@/lib/format";
import { allowSound } from "@/lib/countdown/sound";
import { COUNTDOWN_PATH, countdownSeason, recapSeason } from "@/lib/season";
import { firstView, showPersonality } from "@/lib/personality";
import { computeStats, headline, type PeriodStats } from "@/lib/stats";
import { SAMPLE_PLAN, setSample, usePlan, useTokAi, type Snapshot } from "@/lib/store";
import { TOOLS } from "@/lib/tools";
import { cn } from "@/lib/utils";
import {
  ActivityChart,
  DayWindows,
  HoursStrip,
  Models,
  SplitBar,
  TopProjects,
  WeekdayBars,
} from "./charts";
import { DataDialog } from "./data-dialog";
import { Panel } from "./panel";
import { ShareSheet } from "./share-sheet";
import { Story } from "./story";
import { ValueCard } from "./value-card";

const PERIODS: { value: Period; label: string }[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

const LAST: Record<Period, string> = { week: "last week", month: "last month", year: "last year" };

function Delta({
  now,
  before,
  period,
  unit = "",
}: {
  now: number;
  before: number;
  period: Period;
  unit?: string;
}) {
  // With nothing before it, every number would look like a jump.
  if (before === 0) return null;
  const diff = now - before;
  const up = diff > 0;
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center rounded-[4px] px-2.5 text-sm font-medium tabular-nums",
        diff === 0
          ? "bg-wash text-ink-soft"
          : up
            ? "bg-mint/20 text-mint"
            : "bg-pop/15 text-[#ff9cc6]",
      )}
    >
      {diff === 0 ? "Same as" : `${up ? "+" : "−"}${formatInt(Math.abs(diff))}${unit} vs`}{" "}
      {LAST[period]}
    </span>
  );
}

function ActiveDays({ stats }: { stats: PeriodStats }) {
  const month = stats.range.period === "month";
  return (
    <section
      aria-labelledby="active-title"
      className="rounded-[8px] border border-line bg-sheet p-6 sm:p-8 lg:col-span-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="active-title" className="text-[17px] font-semibold">
          Active days
        </h2>
        <Delta now={stats.activeDays} before={stats.prev.activeDays} period={stats.range.period} />
      </div>
      <div className={cn("mt-4 grid gap-7", month && "sm:grid-cols-[2fr_3fr] sm:gap-10")}>
        <div>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <span className="text-[clamp(4.5rem,11vw,7rem)] leading-[0.8] font-bold num">
              {stats.activeDays}
            </span>
            <span className="text-lg leading-tight text-ink-soft">
              of {stats.elapsed} {stats.range.isCurrent ? "days so far" : "days"}
            </span>
          </div>
          <p className="mt-5 max-w-xl text-lg leading-snug">{headline(stats)}</p>
        </div>
        <DayWindows key={stats.range.title} stats={stats} />
      </div>
    </section>
  );
}

function Persona({ stats, onPlay }: { stats: PeriodStats; onPlay: () => void }) {
  return (
    <section
      aria-labelledby="persona-title"
      className="flex flex-col rounded-[8px] border border-line bg-night p-6 text-white sm:p-8"
    >
      <h2 id="persona-title" className="text-[15px] text-white/70">
        Your AI personality
      </h2>
      {stats.archetype ? (
        <>
          <p className="mt-3 text-[clamp(2.5rem,5vw,3.4rem)] leading-[0.92] font-bold squeeze text-sun">
            {stats.archetype.name}
          </p>
          <p className="mt-4 leading-snug text-white/80">{stats.archetype.line}</p>
        </>
      ) : (
        <p className="mt-3 leading-snug text-white/80">
          Send at least 20 prompts in this period and TokAi will work out your style.
        </p>
      )}
      <dl className="mt-8 mb-8 grid grid-cols-2 gap-4 border-t border-white/15 pt-6">
        <div>
          <dt className="text-sm text-white/65">Current streak</dt>
          <dd className="mt-1 text-4xl font-bold num">
            {stats.streak.current}
            <span className="ml-1.5 text-base font-medium text-white/65">
              {stats.streak.current === 1 ? "day" : "days"}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-white/65">Longest ever</dt>
          <dd className="mt-1 text-4xl font-bold num">
            {stats.streak.longest}
            <span className="ml-1.5 text-base font-medium text-white/65">
              {stats.streak.longest === 1 ? "day" : "days"}
            </span>
          </dd>
        </div>
      </dl>
      <Button
        variant="light"
        className="mt-auto self-start"
        onClick={onPlay}
        disabled={stats.prompts === 0}
      >
        <Play className="fill-current" aria-hidden /> Play your recap
      </Button>
    </section>
  );
}

/** Checked together, like the AI colors in tools.ts. */
const TOKEN_PARTS = [
  { key: "input", label: "In", color: "#d28e05" },
  { key: "output", label: "Out", color: "#8a7cff" },
  { key: "cache", label: "Cache", color: "#0f9fc4" },
] as const;

function Tiles({ stats }: { stats: PeriodStats }) {
  const t = stats.tokens;
  const pct = (n: number) => (t.total ? (n / t.total) * 100 : 0);
  const promptChange =
    stats.prev.prompts > 0 ? (stats.prompts - stats.prev.prompts) / stats.prev.prompts : null;
  const cells = [
    {
      label: "Prompts",
      value: formatInt(stats.prompts),
      sub:
        promptChange === null
          ? "Nothing to compare with yet"
          : // Past a 3x jump a percentage stops meaning much ("Up 14350%").
            promptChange > 3
            ? `Up from ${formatInt(stats.prev.prompts)} ${LAST[stats.range.period]}`
            : `${promptChange >= 0 ? "Up" : "Down"} ${formatPct(Math.abs(promptChange))} on ${LAST[stats.range.period]}`,
    },
    {
      label: "Sessions",
      value: formatInt(stats.sessions),
      sub: stats.sessions
        ? `${stats.promptsPerSession.toFixed(1)} prompts per session`
        : "No sessions yet",
    },
    {
      label: "Tokens",
      value: formatCompact(t.total),
      sub: !t.total
        ? "No tokens yet"
        : t.exactShare >= 0.995
          ? "All exact, from your agent's logs"
          : t.exactShare <= 0.005
            ? "Estimated from text length"
            : `${formatPct(t.exactShare)} exact, the rest estimated`,
      bar: t.total > 0,
    },
    {
      label: "Busiest day",
      value: stats.busiestDay ? formatInt(stats.busiestDay.prompts) : "0",
      sub: stats.busiestDay ? `prompts on ${formatDay(stats.busiestDay.d)}` : "No activity yet",
    },
  ];
  return (
    <section
      aria-label="Totals"
      className="grid grid-cols-2 overflow-hidden rounded-[8px] border border-line bg-sheet lg:col-span-3 lg:grid-cols-4"
    >
      {cells.map((c, i) => (
        <div
          key={c.label}
          className={cn(
            "p-5 sm:p-6",
            i % 2 === 1 && "border-l border-line",
            i >= 2 && "border-t border-line lg:border-t-0",
            i === 2 && "lg:border-l",
          )}
        >
          <p className="text-[15px] font-semibold">{c.label}</p>
          <p className="mt-2 text-[clamp(2.5rem,5vw,3.25rem)] leading-none font-bold num">
            {c.value}
          </p>
          {c.bar && (
            <div className="mt-3">
              <div
                className="flex h-2 gap-[2px] overflow-hidden rounded-[2px]"
                role="img"
                aria-label={`Input ${formatPct(pct(t.input) / 100)}, output ${formatPct(pct(t.output) / 100)}, cache ${formatPct(pct(t.cache) / 100)}`}
              >
                {TOKEN_PARTS.map((x) => (
                  <span key={x.key} style={{ width: `${pct(t[x.key])}%`, background: x.color }} />
                ))}
              </div>
              <p
                className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-soft"
                aria-hidden
              >
                {TOKEN_PARTS.map((x) => (
                  <span key={x.key} className="flex items-center gap-1.5">
                    <span className="size-2 rounded-[2px]" style={{ background: x.color }} />
                    {x.label} {formatCompact(t[x.key])}
                  </span>
                ))}
              </p>
            </div>
          )}
          <p className="mt-2 text-sm leading-snug text-ink-soft">{c.sub}</p>
        </div>
      ))}
    </section>
  );
}

function EmptyState() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start justify-center px-5 py-20 sm:px-8">
      <GateArt className="-ml-6 h-40" />
      <h1 className="mt-4 text-5xl leading-[0.95] font-bold squeeze sm:text-6xl">
        Your city isn&apos;t built yet.
      </h1>
      <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-soft">
        Connect an AI to see your own numbers, or look around with a sample first.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/connect" className={buttonVariants({ size: "lg" })}>
          Connect your AI
        </Link>
        <SampleButton variant="outline" size="lg">
          Explore with sample data
        </SampleButton>
      </div>
    </main>
  );
}

export function Dashboard() {
  use(browser("Stats are computed from data kept in this browser's localStorage."));
  const snap = useTokAi();
  // A demo opens on its whole year, also when it's switched on or off here.
  return <Stats key={snap.demo} snap={snap} />;
}

function Stats({ snap }: { snap: Snapshot }) {
  const savedPlan = usePlan();
  const plan = savedPlan ?? (snap.sample ? SAMPLE_PLAN : null);
  const [period, setPeriod] = useState<Period>(() => firstView(snap.demo).period);
  const [offset, setOffset] = useState(() => firstView(snap.demo).offset);
  const [story, setStory] = useState(false);
  const [share, setShare] = useState(false);
  const [data, setData] = useState(false);
  const [hideNames, setHideNames] = useState(false);

  const stats = useMemo(
    () => computeStats(snap.records, period, offset),
    [snap.records, period, offset],
  );
  // The cursor's name tag says the same as the card. Without stats there's no card.
  const personality = snap.records.length ? (stats.archetype?.name ?? null) : undefined;
  useEffect(() => {
    showPersonality(personality);
    return () => showPersonality(undefined);
  }, [personality]);
  const earliest = useMemo(
    () => snap.records.reduce((m, r) => (r.d < m ? r.d : m), "9999"),
    [snap.records],
  );
  const canGoBack = stats.range.days[0] > earliest;

  if (!snap.records.length) {
    return (
      <>
        <header className="mx-auto flex w-full max-w-6xl items-center px-5 py-5 sm:px-8">
          <Logo />
        </header>
        <EmptyState />
      </>
    );
  }

  const tools = [...new Set(snap.records.map((r) => r.tool))];
  const wrapped = recapSeason(new Date());
  const countdown = countdownSeason(new Date()) !== null;
  // The city is the year being looked at. Today's is the one the season is about.
  const viewed = stats.range.start.getFullYear();
  const hasDays = snap.records.some((r) => r.prompts > 0 && r.d.startsWith(`${viewed}-`));
  const skylineYear = offset < 0 && hasDays ? viewed : cityYear(snap.records);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/70 bg-paper">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-3 py-3 min-[22rem]:px-5 sm:px-8">
          <Logo />
          <div className="ml-auto flex items-center gap-0.5 min-[22rem]:gap-2">
            <Button variant="ghost" size="sm" onClick={() => setData(true)}>
              <Database aria-hidden />
              <span className="hidden sm:inline">Your data</span>
              <span className="sr-only sm:hidden">Your data</span>
            </Button>
            <Button
              variant="ink"
              size="sm"
              onClick={() => setStory(true)}
              disabled={!stats.prompts}
            >
              <Play className="fill-current" aria-hidden />
              <span className="max-sm:sr-only">Recap</span>
            </Button>
            <Button size="sm" onClick={() => setShare(true)} disabled={!stats.prompts}>
              <Share2 aria-hidden />
              Share
            </Button>
          </div>
        </div>
      </header>

      {snap.demo === "labelled" && <DemoLabel />}
      {snap.sample && !snap.demo && (
        <div className="bg-sun text-night">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 sm:px-8">
            <p className="font-medium">
              You&apos;re looking at sample data. None of these numbers are real.
            </p>
            <div className="ml-auto flex gap-2">
              <Link href="/connect" className={buttonVariants({ variant: "ink", size: "sm" })}>
                Connect your AI
              </Link>
              <Button
                variant="ghost"
                size="sm"
                className="text-night hover:bg-night/10"
                onClick={() => setSample(false)}
              >
                {snap.own.length ? "Back to my data" : "Leave sample"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <Skyline
        records={snap.records}
        year={skylineYear}
        title={`${snap.sample ? "A sample" : "Your"} ${skylineYear}`}
        className="border-b border-line"
      >
        {wrapped?.year === skylineYear && (
          <>
            {countdown && (
              <Link
                href={COUNTDOWN_PATH}
                onClick={allowSound}
                className={buttonVariants({ variant: "light" })}
              >
                <Sparkles aria-hidden /> Play the countdown
              </Link>
            )}
            <Button
              variant={countdown ? "glass" : "light"}
              onClick={() => {
                setPeriod("year");
                setOffset(wrapped.offset);
                setStory(true);
              }}
            >
              <Play className="fill-current" aria-hidden /> Year recap
            </Button>
          </>
        )}
      </Skyline>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-8 pb-24 sm:px-8">
        <div className="flex flex-wrap items-center gap-2">
          {tools.map((t) => (
            <span
              key={t}
              className="flex h-10 items-center gap-2 rounded-[4px] border border-line bg-sheet pr-4 pl-2 text-sm font-medium"
            >
              <ToolAvatar tool={t} size="sm" />
              {TOOLS[t].name}
            </span>
          ))}
          <Link
            href="/connect"
            className="flex h-10 items-center gap-1.5 rounded-[4px] border border-dashed border-ink/25 px-4 text-sm font-medium text-ink-soft hover:border-ink/50 hover:text-ink"
          >
            <Plus className="size-4" aria-hidden /> Add AI
          </Link>
        </div>

        <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-[clamp(2rem,5vw,3rem)] leading-[1] font-bold squeeze">
              {stats.range.title}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <div
              role="radiogroup"
              aria-label="Period"
              className="inline-flex rounded-[4px] bg-wash p-1"
            >
              {PERIODS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  role="radio"
                  aria-checked={period === p.value}
                  onClick={() => {
                    setPeriod(p.value);
                    setOffset(0);
                  }}
                  className={cn(
                    "h-9 rounded-[4px] px-4 text-sm font-medium transition-colors",
                    period === p.value ? "bg-neon text-night" : "text-ink-soft hover:text-ink",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setOffset((o) => o - 1)}
              disabled={!canGoBack}
            >
              <ChevronLeft aria-hidden />
              <span className="sr-only">Previous {period}</span>
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setOffset((o) => o + 1)}
              disabled={offset >= 0}
            >
              <ChevronRight aria-hidden />
              <span className="sr-only">Next {period}</span>
            </Button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <ValueCard stats={stats} sample={snap.sample} />
          <ActiveDays stats={stats} />
          <Persona stats={stats} onPlay={() => setStory(true)} />
          <Tiles stats={stats} />

          <Panel
            id="activity"
            title={stats.range.period === "year" ? "Prompts per month" : "Prompts per day"}
            className="lg:col-span-2"
          >
            <ActivityChart stats={stats} />
          </Panel>
          <Panel id="split" title="Which AI you used">
            <SplitBar stats={stats} />
          </Panel>

          <Panel
            id="hours"
            title="When you work"
            aside={
              stats.peakHour !== null
                ? `Peak at ${stats.peakHour === 0 ? "midnight" : formatHourShort(stats.peakHour)}`
                : undefined
            }
          >
            <HoursStrip stats={stats} />
          </Panel>
          <Panel id="weekdays" title="Day of the week">
            <WeekdayBars stats={stats} />
          </Panel>
          <Panel id="insights" title="Worth noticing">
            {stats.insights.length ? (
              <ul className="space-y-4">
                {stats.insights.map((x) => (
                  <li key={x} className="flex gap-3 leading-snug">
                    <span aria-hidden className="mt-1.5 size-2.5 shrink-0 bg-neon" />
                    {x}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-soft">
                Not enough activity in this period to spot patterns yet.
              </p>
            )}
          </Panel>

          <Panel
            id="projects"
            title="Top projects and chats"
            className="lg:col-span-2"
            aside={
              <button
                type="button"
                onClick={() => setHideNames((h) => !h)}
                className="-my-2 flex min-h-11 items-center gap-1.5 rounded-[4px] px-2 hover:text-ink"
                aria-pressed={hideNames}
              >
                {hideNames ? (
                  <Eye className="size-4" aria-hidden />
                ) : (
                  <EyeOff className="size-4" aria-hidden />
                )}
                {hideNames ? "Show names" : "Hide names"}
              </button>
            }
          >
            <TopProjects stats={stats} hidden={hideNames} />
          </Panel>
          <Panel id="models" title="Models">
            <Models stats={stats} />
          </Panel>
        </div>
      </main>

      <Story
        stats={stats}
        records={snap.records}
        sample={snap.sample}
        plan={plan}
        open={story}
        onOpenChange={setStory}
        onShare={() => {
          setStory(false);
          setShare(true);
        }}
      />
      <ShareSheet
        stats={stats}
        records={snap.records}
        sample={snap.sample}
        plan={plan}
        open={share}
        onOpenChange={setShare}
      />
      <DataDialog snap={snap} open={data} onOpenChange={setData} />
    </>
  );
}

function formatHourShort(h: number) {
  return h < 12 ? `${h} am` : h === 12 ? "noon" : `${h - 12} pm`;
}
