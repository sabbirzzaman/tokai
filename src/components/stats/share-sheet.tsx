"use client";

import { Download, LoaderCircle, Share2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CARD_LIGHTS, cardData, type CardFormat, type CardLight } from "@/lib/card";
import { renderCard } from "@/lib/card-draw";
import { periodCity } from "@/lib/city/period";
import type { PeriodStats } from "@/lib/stats";
import type { DayRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

const LIGHT_NAMES: Record<CardLight, string> = { pink: "Pink", cyan: "Cyan", amber: "Amber" };
const LIGHTS = Object.keys(CARD_LIGHTS) as CardLight[];

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{label}</legend>
      <div className="mt-2 inline-flex rounded-[4px] bg-wash p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "relative flex h-9 cursor-pointer items-center rounded-[4px] px-4 text-sm font-medium has-focus-visible:outline-3 has-focus-visible:outline-neon",
              value === o.value ? "bg-neon text-night" : "text-ink-soft hover:text-ink",
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={label}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ShareSheet({
  stats,
  records,
  sample,
  plan,
  open,
  onOpenChange,
}: {
  stats: PeriodStats;
  records: DayRecord[];
  sample: boolean;
  /** Monthly plan price, 0 for pay-per-use, null when not picked. */
  plan: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [light, setLight] = useState<CardLight>("pink");
  const [format, setFormat] = useState<CardFormat>("post");
  const [tokens, setTokens] = useState(true);
  const [value, setValue] = useState(true);
  const hasValue = stats.value.dollars >= 1;
  const [card, setCard] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const data = useMemo(
    () => cardData(stats, { tokens, sample, value, plan }),
    [stats, tokens, sample, value, plan],
  );
  const place = useMemo(() => periodCity(stats, records), [stats, records]);
  const name = `tokai-${stats.range.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;

  // Drawn as soon as anything changes, so saving and sharing never have to wait.
  useEffect(() => {
    if (!open) return;
    let live = true;
    renderCard(data, place, format, light, name)
      .then((file) => {
        if (!live) return;
        setCard({ file, url: URL.createObjectURL(file) });
        setError(null);
      })
      .catch(() => live && setError("This browser couldn't draw the card."));
    return () => {
      live = false;
    };
  }, [open, data, place, format, light, name]);
  useEffect(() => () => void (card && URL.revokeObjectURL(card.url)), [card]);

  const canShare = card !== null && "share" in navigator;

  function download() {
    if (!card) return;
    const a = document.createElement("a");
    a.href = card.url;
    a.download = card.file.name;
    a.click();
  }

  async function share() {
    if (!card) return;
    setError(null);
    try {
      if (navigator.canShare?.({ files: [card.file] })) {
        await navigator.share({ files: [card.file] });
      } else download();
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setError("Sharing didn't work here. Save the card instead.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] gap-0 overflow-y-auto rounded-[8px] bg-sheet p-0 sm:max-w-3xl">
        <div className="grid sm:grid-cols-[1fr_1.05fr]">
          <div className="flex items-center justify-center bg-paper p-6 sm:rounded-l-[8px] sm:p-8">
            <div
              className={cn(
                "relative w-full overflow-hidden rounded-[4px] bg-night",
                format === "post" ? "aspect-[4/5] max-w-72" : "aspect-[9/16] max-w-56",
              )}
            >
              {card ? (
                // eslint-disable-next-line @next/next/no-img-element -- drawn on this device
                <img
                  src={card.url}
                  alt={`${data.heading}: ${data.sign} ${data.about}, above a city where taller buildings are busier ${stats.range.period === "year" ? "weeks" : "days"}`}
                  className="size-full object-cover"
                />
              ) : (
                <LoaderCircle
                  className="absolute inset-0 m-auto size-7 animate-spin text-ink-soft"
                  aria-hidden
                />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-6 p-6 sm:p-8">
            <div>
              <DialogTitle className="text-3xl leading-tight font-bold squeeze">
                Share your {stats.range.period === "week" ? "week" : stats.range.title}
              </DialogTitle>
              <DialogDescription className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                It&apos;s drawn on this device and nothing is uploaded. It has numbers only: no
                project names, chat titles or anything you wrote.
              </DialogDescription>
            </div>

            <Segmented
              label="Size"
              value={format}
              onChange={setFormat}
              options={[
                { value: "post", label: "Post 4:5" },
                { value: "story", label: "Story 9:16" },
              ]}
            />

            <fieldset>
              <legend className="text-sm font-medium">Sign color</legend>
              <div className="mt-2 flex gap-2">
                {LIGHTS.map((x) => (
                  <label
                    key={x}
                    className={cn(
                      "grid size-11 cursor-pointer place-items-center rounded-[4px] border-2 has-focus-visible:outline-3 has-focus-visible:outline-neon",
                      light === x ? "border-ink" : "border-line hover:border-ink/40",
                    )}
                  >
                    <input
                      type="radio"
                      name="card-light"
                      className="sr-only"
                      checked={light === x}
                      onChange={() => setLight(x)}
                    />
                    <span className="size-6 rounded-[2px]" style={{ background: CARD_LIGHTS[x] }} />
                    <span className="sr-only">{LIGHT_NAMES[x]}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {hasValue && (
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-[4px] bg-paper px-4 py-2.5">
                <span>
                  <span className="block text-[15px] font-medium">Show what it was worth</span>
                  <span className="block text-sm text-ink-soft">
                    {plan
                      ? "Value at API prices, compared with your plan"
                      : "Value at API prices. Pick your plan on the stats page to compare"}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={value}
                  onChange={(e) => setValue(e.target.checked)}
                  className="size-5 shrink-0 accent-[#2FE6FF]"
                />
              </label>
            )}

            <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-[4px] bg-paper px-4">
              <span className="text-[15px] font-medium">Show token count</span>
              <input
                type="checkbox"
                checked={tokens}
                onChange={(e) => setTokens(e.target.checked)}
                className="size-5 accent-[#2FE6FF]"
              />
            </label>

            {sample && (
              <p className="text-sm text-ink-soft">
                This card is made from sample data and says so in the corner.
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            <div className="mt-auto flex flex-wrap gap-3">
              {canShare && (
                <Button onClick={share}>
                  <Share2 aria-hidden /> Share
                </Button>
              )}
              <Button
                variant={canShare ? "outline" : "default"}
                onClick={download}
                disabled={!card}
              >
                <Download aria-hidden /> Save image
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
