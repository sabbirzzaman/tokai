"use client";

import { Download, LoaderCircle, Share2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CARD_THEMES, cardData, cardQuery, type CardFormat, type CardTheme } from "@/lib/card";
import type { PeriodStats } from "@/lib/stats";
import { cn } from "@/lib/utils";

const SWATCH: Record<CardTheme, { bg: string; name: string }> = {
  ultra: { bg: "#3D2BFF", name: "Ultramarine" },
  pop: { bg: "#FF4D8D", name: "Pink" },
  sun: { bg: "#FFC83D", name: "Sun" },
  ink: { bg: "#191541", name: "Ink" },
};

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
      <div className="mt-2 inline-flex rounded-full bg-wash p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "relative flex h-9 cursor-pointer items-center rounded-full px-4 text-sm font-medium has-focus-visible:outline-3 has-focus-visible:outline-ultra",
              value === o.value
                ? "bg-sheet shadow-[0_1px_2px_rgba(25,21,65,0.15)]"
                : "text-ink-soft",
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
  sample,
  plan,
  open,
  onOpenChange,
}: {
  stats: PeriodStats;
  sample: boolean;
  /** Monthly plan price, 0 for pay-per-use, null when not picked. */
  plan: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [theme, setTheme] = useState<CardTheme>("ultra");
  const [format, setFormat] = useState<CardFormat>("post");
  const [tokens, setTokens] = useState(true);
  const [value, setValue] = useState(true);
  const hasValue = stats.value.dollars >= 1;
  const [busy, setBusy] = useState<"download" | "share" | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const src = useMemo(
    () => `/api/card?${cardQuery(cardData(stats, { tokens, sample, value, plan }), theme, format)}`,
    [stats, tokens, sample, value, plan, theme, format],
  );
  const filename = `tokai-${stats.range.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  async function getFile() {
    const res = await fetch(src);
    if (!res.ok) throw new Error("render failed");
    const blob = await res.blob();
    return new File([blob], filename, { type: "image/png" });
  }

  async function download() {
    setBusy("download");
    setError(null);
    try {
      const file = await getFile();
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("The card didn't render. Try again in a moment.");
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    setBusy("share");
    setError(null);
    try {
      const file = await getFile();
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `My ${stats.range.title} with AI` });
      } else {
        await download();
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setError("Sharing didn't work here. Download the card instead.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] gap-0 overflow-y-auto rounded-[28px] bg-sheet p-0 sm:max-w-3xl">
        <div className="grid sm:grid-cols-[1fr_1.05fr]">
          <div className="flex items-center justify-center bg-paper p-6 sm:rounded-l-[28px] sm:p-8">
            <div
              className={cn(
                "relative w-full overflow-hidden rounded-[18px] bg-wash shadow-[0_20px_40px_-20px_rgba(25,21,65,0.45)]",
                format === "post" ? "aspect-[4/5] max-w-72" : "aspect-[9/16] max-w-56",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG */}
              <img
                key={src}
                src={src}
                alt={`Share card for ${stats.range.title}: ${stats.activeDays} active days, ${stats.prompts} prompts`}
                className={cn(
                  "size-full object-cover transition-opacity",
                  loaded === src ? "opacity-100" : "opacity-0",
                )}
                onLoad={() => setLoaded(src)}
              />
              {loaded !== src && (
                <LoaderCircle
                  className="absolute inset-0 m-auto size-7 animate-spin text-ink-soft"
                  aria-hidden
                />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-6 p-6 sm:p-8">
            <div>
              <DialogTitle className="text-3xl leading-tight font-bold tracking-[-0.03em] squeeze">
                Share your {stats.range.title}
              </DialogTitle>
              <DialogDescription className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                The card has numbers only. No project names, chat titles or anything you wrote. Our
                server draws the image, so the numbers on it are sent there.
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
              <legend className="text-sm font-medium">Color</legend>
              <div className="mt-2 flex gap-2">
                {CARD_THEMES.map((t) => (
                  <label
                    key={t}
                    className={cn(
                      "grid size-11 cursor-pointer place-items-center rounded-full border-2 has-focus-visible:outline-3 has-focus-visible:outline-ultra",
                      theme === t ? "border-ink" : "border-transparent",
                    )}
                  >
                    <input
                      type="radio"
                      name="card-color"
                      className="sr-only"
                      checked={theme === t}
                      onChange={() => setTheme(t)}
                    />
                    <span className="size-8 rounded-full" style={{ background: SWATCH[t].bg }} />
                    <span className="sr-only">{SWATCH[t].name}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {hasValue && (
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-[16px] bg-paper px-4 py-2.5">
                <span>
                  <span className="block text-[15px] font-medium">Show what it was worth</span>
                  <span className="block text-sm text-ink-soft">
                    {plan
                      ? "Value at API prices, compared with your plan"
                      : "Value at API prices. Pick your plan on the dashboard to compare"}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={value}
                  onChange={(e) => setValue(e.target.checked)}
                  className="size-5 shrink-0 accent-[#3D2BFF]"
                />
              </label>
            )}

            <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-[16px] bg-paper px-4">
              <span className="text-[15px] font-medium">Show token count</span>
              <input
                type="checkbox"
                checked={tokens}
                onChange={(e) => setTokens(e.target.checked)}
                className="size-5 accent-[#3D2BFF]"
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
              <Button onClick={download} disabled={busy !== null}>
                {busy === "download" ? (
                  <LoaderCircle className="animate-spin" aria-hidden />
                ) : (
                  <Download aria-hidden />
                )}
                Download PNG
              </Button>
              {canShare && (
                <Button variant="outline" onClick={share} disabled={busy !== null}>
                  {busy === "share" ? (
                    <LoaderCircle className="animate-spin" aria-hidden />
                  ) : (
                    <Share2 aria-hidden />
                  )}
                  Share
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
