"use client";

import { Moon, Play, Share2, Volume2, VolumeX, X } from "lucide-react";
import Link from "next/link";
import { use, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { browser } from "react-dom";
import { LOGO_ON_DARK, LogoArt } from "@/components/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { RUN_UP } from "@/lib/countdown/draw";
import { buildShow, decodeShow } from "@/lib/countdown/show";
import { allowSound, setSound, useSoundtrack } from "@/lib/countdown/sound";
import { isDemoHash } from "@/lib/demo";
import { sampleRecords } from "@/lib/sample";
import { COUNTDOWN_YEAR, midnightStart } from "@/lib/season";
import { useTokAi } from "@/lib/store";
import type { DayRecord } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Player } from "./player";
import { SendLink } from "./send-link";
import { ShareYear } from "./share-year";

const CONNECT = "/connect?tool=claude-code";
const DAY = 86_400_000;
/** Time to stand at the gate and walk up to it before the count begins. */
const LEAD_IN = (RUN_UP + 0.7) * 1000;

function onHash(change: () => void) {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}

function onMotion(change: () => void) {
  const q = window.matchMedia("(prefers-reduced-motion: reduce)");
  q.addEventListener("change", change);
  return () => q.removeEventListener("change", change);
}

/** Keeps a phone from sleeping while it waits for midnight. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let live = true;
    navigator.wakeLock.request("screen").then(
      (l) => {
        if (live) lock = l;
        else void l.release();
      },
      () => undefined,
    );
    return () => {
      live = false;
      void lock?.release();
    };
  }, [on]);
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
};

export function YearPage() {
  use(browser("The countdown is made from this browser's saved stats or the link's fragment."));
  const { own } = useTokAi();
  const fragment = useSyncExternalStore(onHash, () => window.location.hash);
  // "#demo" isn't somebody's year. The store has already taken it.
  const hash = isDemoHash(fragment) ? "" : fragment;
  // A different link is a different countdown, so it starts from the top.
  return <Countdown key={hash} hash={hash} own={own} />;
}

function Countdown({ hash, own }: { hash: string; own: DayRecord[] }) {
  const still = useSyncExternalStore(
    onMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  const { show, kind } = useMemo(() => {
    const linked = hash.length > 1 ? decodeShow(hash) : null;
    if (linked) return { show: linked, kind: "shared" as const };
    const mine = buildShow(own, COUNTDOWN_YEAR);
    if (mine) return { show: mine, kind: "own" as const };
    return { show: buildShow(sampleRecords(), COUNTDOWN_YEAR), kind: "sample" as const };
  }, [hash, own]);
  const hasOwn = useMemo(() => buildShow(own, COUNTDOWN_YEAR) !== null, [own]);
  const badLink = hash.length > 1 && kind !== "shared";

  // Starts by itself, unless the person asked their device for less motion.
  const [startAt, setStartAt] = useState<number | null>(() =>
    still ? null : Date.now() + LEAD_IN,
  );
  const [now, setNow] = useState(() => Date.now());
  const [share, setShare] = useState(false);

  // Waiting for midnight. The clock makes way for the walk to the gate.
  const waiting = startAt !== null && startAt - now > 3000;
  const playing = startAt !== null && !waiting;
  const untilStart = midnightStart() - now;
  useWakeLock(waiting);
  const sound = useSoundtrack(show, playing ? startAt : null);

  useEffect(() => {
    if (playing) return;
    const id = window.setInterval(() => setNow(Date.now()), waiting ? 100 : 1000);
    return () => window.clearInterval(id);
  }, [playing, waiting]);

  const play = (at: number) => {
    allowSound();
    setNow(Date.now());
    setStartAt(at);
  };
  const end = useCallback(() => {
    setNow(Date.now());
    setStartAt(null);
  }, []);

  // Sample history can start after a past year; there's nothing to draw then.
  if (!show) return null;
  const primary = kind === "own";

  return (
    <main className="bg-night text-white">
      <h1 className="sr-only">{show.year} with AI, as a 12-second countdown</h1>
      <section data-cursor-off className="relative h-dvh min-h-[34rem] overflow-hidden">
        <Player
          show={show}
          startAt={startAt}
          onEnd={end}
          top={76}
          inset={132}
          calm={still}
          sample={kind === "sample"}
          className="absolute inset-0"
        />

        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 sm:p-6">
          <Link href="/" aria-label="TokAi home" className="rounded-lg">
            <LogoArt height={32} colors={LOGO_ON_DARK} />
          </Link>
          <div className="flex items-center gap-2">
            {kind === "sample" && (
              <span className="rounded-[4px] bg-sun px-3 py-1.5 text-sm font-medium text-night">
                Sample data
              </span>
            )}
            <button
              type="button"
              onClick={() => setSound(!sound)}
              className="flex h-11 items-center gap-2 rounded-[4px] px-3 text-sm font-medium hover:bg-white/15"
            >
              {sound ? (
                <Volume2 className="size-5" aria-hidden />
              ) : (
                <VolumeX className="size-5" aria-hidden />
              )}
              <span className="sr-only">Turn the sound {sound ? "off" : "on"}</span>
              <span aria-hidden>{sound ? "Sound on" : "Sound off"}</span>
            </button>
            {primary && (
              <Link
                href="/stats"
                className="grid size-11 place-items-center rounded-[4px] hover:bg-white/15"
              >
                <X className="size-5" aria-hidden />
                <span className="sr-only">Close and go to my stats</span>
              </Link>
            )}
          </div>
        </div>

        {waiting && (
          <div
            className="absolute inset-x-0 top-[18%] flex flex-col items-center gap-3 px-6 text-center"
            role="timer"
          >
            <p className="text-lg text-white/75">Your countdown starts in</p>
            <p className="text-[clamp(4rem,18vw,9rem)] leading-none font-bold num">
              {clock(startAt - now)}
            </p>
            <p className="max-w-sm text-white/75">
              It hits zero at midnight. Keep this page open and your screen on.
            </p>
          </div>
        )}

        <div
          className={cn(
            "absolute inset-x-0 bottom-0 flex h-[132px] flex-col items-center justify-center gap-2.5 px-4 transition-opacity duration-500",
            playing &&
              "pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100",
          )}
        >
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {waiting ? (
              <Button variant="light" onClick={end}>
                Cancel
              </Button>
            ) : (
              <>
                {primary ? (
                  <Button variant="light" onClick={() => setShare(true)}>
                    <Share2 aria-hidden /> Share it
                  </Button>
                ) : hasOwn ? (
                  <Button variant="light" onClick={() => (window.location.hash = "")}>
                    Play mine
                  </Button>
                ) : (
                  <>
                    <Link
                      href={CONNECT}
                      className={cn(buttonVariants({ variant: "light" }), "pointer-coarse:hidden")}
                    >
                      Make mine
                    </Link>
                    <SendLink variant="light" className="hidden pointer-coarse:inline-flex" />
                  </>
                )}
                <Button variant="glass" onClick={() => play(Date.now() + LEAD_IN)}>
                  <Play className="fill-current" aria-hidden /> {still ? "Play" : "Play again"}
                </Button>
                {untilStart > 0 && untilStart < DAY && (
                  <Button variant="glass" onClick={() => play(midnightStart())}>
                    <Moon aria-hidden /> Land on midnight
                  </Button>
                )}
              </>
            )}
          </div>
          {!waiting && (
            <p className="text-center text-sm text-white/70">
              {badLink
                ? "That link was cut off, so this isn't the countdown you were sent."
                : primary
                  ? untilStart >= DAY
                    ? "Come back on December 31 to make it land on midnight."
                    : "Every beam of light is a day you used AI."
                  : hasOwn
                    ? "Every beam of light is a day they used AI."
                    : "Works with Claude Code. One command on your computer, no account needed."}
            </p>
          )}
        </div>
      </section>

      {primary && (
        <section className="mx-auto max-w-2xl px-5 py-16 sm:px-8">
          <h2 className="text-3xl leading-tight font-bold squeeze">Keep more of {show.year + 1}</h2>
          <p className="mt-3 leading-relaxed text-ink-soft">
            Claude Code deletes its detailed logs after 30 days, and the token counts go with them.
            To keep a full year, add this line to{" "}
            <code className="font-mono text-[0.9em]">~/.claude/settings.json</code>. The logs stay
            on your computer and take up some disk space.
          </p>
          <pre className="mt-5 overflow-x-auto rounded-[4px] border border-line bg-sheet p-5 font-mono text-sm">
            {`"cleanupPeriodDays": 400`}
          </pre>
        </section>
      )}

      {primary && share && <ShareYear show={show} open={share} onOpenChange={setShare} />}
    </main>
  );
}
