"use client";

import { useId, useState } from "react";
import { formatUsd, PLAN_PRESETS, PRICES_AS_OF } from "@/lib/pricing";
import { formatShort } from "@/lib/dates";
import { formatCompact, formatInt } from "@/lib/format";
import type { PeriodStats } from "@/lib/stats";
import { SAMPLE_PLAN, setPlan, usePlan } from "@/lib/store";
import { cn } from "@/lib/utils";
import { planVerdict } from "@/lib/value";

const asOf = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

function multipleText(m: number) {
  return m >= 10 ? `${Math.round(m)}×` : `${m.toFixed(1)}×`;
}

function PlanPicker({ plan, sample }: { plan: number | null; sample: boolean }) {
  const inputId = useId();
  const isPreset = PLAN_PRESETS.some((p) => p.monthly === plan);
  const [custom, setCustom] = useState(plan && !isPreset ? String(plan) : "");

  const chip = (selected: boolean) =>
    cn(
      "flex h-11 items-center rounded-full px-4 text-sm font-medium transition-colors",
      selected ? "bg-white text-night" : "bg-white/12 text-white hover:bg-white/20",
    );

  function commitCustom() {
    const n = Number(custom.replace(/[^0-9.]/g, ""));
    if (n > 0) setPlan(n);
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium text-white/75">
        What do you pay for Claude Code each month?
      </legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {PLAN_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={plan === p.monthly}
            onClick={() => {
              setCustom("");
              setPlan(p.monthly);
            }}
            className={chip(plan === p.monthly)}
          >
            {p.label.replace(" a month", "")}
          </button>
        ))}
        <label
          htmlFor={inputId}
          className={cn(
            chip(!!plan && !isPreset),
            "gap-1 pr-2 focus-within:ring-2 focus-within:ring-white",
          )}
        >
          <span aria-hidden>$</span>
          <span className="sr-only">Other amount in dollars per month</span>
          <input
            id={inputId}
            inputMode="decimal"
            placeholder="Other"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onBlur={commitCustom}
            onKeyDown={(e) => e.key === "Enter" && commitCustom()}
            className="w-16 bg-transparent outline-none placeholder:text-current placeholder:opacity-70"
          />
        </label>
        <button
          type="button"
          aria-pressed={plan === 0}
          onClick={() => {
            setCustom("");
            setPlan(0);
          }}
          className={chip(plan === 0)}
        >
          I pay per use
        </button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-white/60">
        {sample ? `The sample assumes a $${SAMPLE_PLAN} plan. ` : "Saved on this device only. "}
        Plan prices change, so check yours.
      </p>
    </fieldset>
  );
}

/**
 * The money view: what this period's coding-agent usage would have cost at
 * API list prices, next to what the person pays for their plan.
 */
export function ValueCard({ stats, sample }: { stats: PeriodStats; sample: boolean }) {
  const saved = usePlan();
  const plan = saved ?? (sample ? SAMPLE_PLAN : null);
  const v = stats.value;
  const verdict = planVerdict(v, plan);
  const soFar = stats.range.isCurrent ? " so far" : "";

  if (v.dollars <= 0 && v.daysWithoutUsage === 0) return null;

  let line: string;
  if (v.dollars <= 0) {
    line =
      "Claude Code had already deleted the token counts for these days, so there's nothing to price.";
  } else if (plan === null) {
    line = `That's what Claude Code would have billed you ${stats.range.noun}${soFar} on pay-as-you-go. Pick your plan to see if it's paying off.`;
  } else if (plan === 0) {
    line = `What you'd have paid ${stats.range.noun}${soFar} on pay-as-you-go. If that's more than a plan costs, a plan would save you money.`;
  } else if (!verdict) {
    line = "Pick your plan to compare.";
  } else if (verdict.better === "plan") {
    line = `${multipleText(verdict.multiple)} what your ${formatUsd(plan)} plan costs. The subscription is paying off.`;
  } else {
    line = `Less than your ${formatUsd(plan)} plan costs${stats.range.period === "week" ? " for a week" : ""}. Paying per use would have saved you ${formatUsd(verdict.planCost - v.dollars)}${soFar}.`;
  }

  return (
    <section
      aria-labelledby="value-title"
      className="grid gap-8 rounded-[32px] bg-ultra p-6 text-white sm:p-8 lg:col-span-3 lg:grid-cols-[1.2fr_1fr] lg:gap-12"
    >
      <div>
        <h2 id="value-title" className="text-[17px] font-semibold">
          Claude Code at API prices
        </h2>
        <p className="mt-4 text-[clamp(4rem,11vw,7rem)] leading-[0.8] font-bold num">
          {formatUsd(v.dollars)}
        </p>
        <p className="mt-5 max-w-lg text-lg leading-snug">{line}</p>
        {v.dollars > 0 && v.coveredDays !== null && (
          <p className="mt-3 max-w-lg leading-snug text-white/80">
            {`This covers the ${formatInt(v.coveredDays)} ${v.coveredDays === 1 ? "day" : "days"} with full token counts${v.coveredSpan ? (v.coveredDays === 1 ? `, ${formatShort(v.coveredSpan[0])}` : `, between ${formatShort(v.coveredSpan[0])} and ${formatShort(v.coveredSpan[1])}`) : ""}. Your plan is counted for the same days only.`}
          </p>
        )}
        {verdict && verdict.better === "plan" && (
          <div
            className="mt-6 max-w-lg"
            role="img"
            aria-label={`Plan cost ${formatUsd(verdict.planCost)} compared with ${formatUsd(v.dollars)} of usage`}
          >
            <div className="flex h-3 gap-1">
              <span
                className="rounded-full bg-sun"
                style={{ width: `${Math.max(2, 100 / verdict.multiple)}%` }}
              />
              <span className="flex-1 rounded-full bg-white/85" />
            </div>
            <p className="mt-2 flex justify-between text-xs text-white/70" aria-hidden>
              <span>Plan {formatUsd(verdict.planCost)}</span>
              <span>Usage {formatUsd(v.dollars)}</span>
            </p>
          </div>
        )}
        <p className="mt-6 text-xs leading-relaxed text-white/60">
          {formatCompact(v.pricedTokens)} exact tokens at Anthropic list prices from{" "}
          {asOf.format(new Date(`${PRICES_AS_OF}T12:00:00`))}, cache writes and reads included. An
          estimate, not a bill.
          {v.unpriced.length > 0 && ` Not priced: ${v.unpriced.join(", ")}.`}
          {v.daysWithoutUsage > 0 &&
            ` ${formatInt(v.daysWithoutUsage)} active ${v.daysWithoutUsage === 1 ? "day has" : "days have"} no full token counts and ${v.daysWithoutUsage === 1 ? "isn't" : "aren't"} priced, because Claude Code deletes its logs after a while.`}
        </p>
      </div>
      <div className="self-center rounded-[24px] bg-night/30 p-5 sm:p-6">
        <PlanPicker key={String(saved)} plan={plan} sample={sample && saved === null} />
      </div>
    </section>
  );
}
