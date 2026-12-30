"use client";

import { DoorOpen, LogOut, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  Suspense,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { browser } from "react-dom";
import { useCity } from "@/components/city/use-city";
import { Button, buttonVariants } from "@/components/ui/button";
import { APPROACH, drawCity, drawWeather, layout, RISE, WALK, type Scene } from "@/lib/city/draw";
import { allowSound } from "@/lib/countdown/sound";
import { canvasFont } from "@/lib/fonts";
import { formatInt } from "@/lib/format";
import { COUNTDOWN_PATH } from "@/lib/season";

type Phase = "outside" | "walking" | "arrived";

const EnterContext = createContext<{ enter: () => void; countdown: boolean }>({
  enter: () => undefined,
  countdown: false,
});

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function CityScene({
  year,
  phase,
  hover,
  countdown,
  stageRef,
  gateRef,
  onEnter,
  onLeave,
  onArrive,
  setHover,
}: {
  year: number;
  phase: Phase;
  hover: boolean;
  countdown: boolean;
  stageRef: RefObject<HTMLDivElement | null>;
  gateRef: RefObject<HTMLButtonElement | null>;
  onEnter: () => void;
  onLeave: () => void;
  onArrive: () => void;
  setHover: (on: boolean) => void;
}) {
  use(browser("The city is drawn on a canvas from this browser's saved stats."));
  const data = useCity(year);
  const city = data?.city;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Without motion there is no loop, so a change of place has to redraw.
  const redraw = reducedMotion() ? phase : null;
  const live = useRef({ phase, hover, entered: 0, invite: 0 });

  useEffect(() => {
    const now = live.current;
    if (phase === "walking" && now.phase === "outside") now.entered = performance.now();
    now.phase = phase;
    now.hover = hover;
  }, [phase, hover]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    const stage = stageRef.current;
    const frame = canvas?.parentElement;
    if (!canvas || !ctx || !stage || !frame || !city) return;
    const still = reducedMotion();
    const start = performance.now();
    const whole = APPROACH + WALK;
    const night = document.createElement("canvas");
    let kept: "outside" | "inside" | null = null;
    let raf = 0;
    let scale = 1;
    let family = "sans-serif";

    const draw = (time: number) => {
      const now = live.current;
      const walking = now.phase !== "outside";
      const inside = still ? whole : Math.min(whole, (time - now.entered) / 1000);
      now.invite += ((now.hover ? 1 : 0) - now.invite) * 0.14;
      const scene: Scene = {
        w: frame.clientWidth,
        h: frame.clientHeight,
        view: window.innerHeight,
        stage: stage.offsetHeight,
        city,
        year,
        t: still ? RISE : (time - start) / 1000,
        inside: walking ? inside : null,
        invite: now.invite,
        family,
      };
      // Once the city has risen it stands still, so one drawing of it is kept
      // and only the rain and traffic are drawn again. Same at the far end.
      const resting = walking ? inside >= whole : scene.t >= RISE;
      const place = walking ? "inside" : "outside";
      if (!resting) kept = null;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (resting && kept !== place) {
        night.width = canvas.width;
        night.height = canvas.height;
        const store = night.getContext("2d", { alpha: false });
        store?.scale(scale, scale);
        if (store) drawCity(store, scene);
        kept = place;
      }
      if (resting) ctx.drawImage(night, 0, 0);
      ctx.scale(scale, scale);
      if (!resting) drawCity(ctx, scene);
      drawWeather(ctx, scene);
      if (now.phase === "walking" && inside >= whole) onArrive();
    };
    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      draw(time);
    };
    const again = () => {
      kept = null;
      draw(performance.now());
    };
    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = frame;
      // Hidden, on the way to another page.
      if (!w || !h) return;
      // Sharp on dense screens, but never more than 4 million pixels.
      scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4e6 / (w * h)));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const place = layout(w, h, stage.offsetHeight, city.lots.length);
      const button = gateRef.current;
      if (button) {
        button.style.width = `${place.gate * 1.6}px`;
        button.style.height = `${place.gate * 1.15}px`;
        button.style.bottom = `${h - place.ground - 8}px`;
      }
      again();
    });
    // Nothing runs while the hero is off screen.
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
      cancelAnimationFrame(raf);
      resize.disconnect();
      view.disconnect();
    };
  }, [city, year, stageRef, gateRef, onArrive, redraw]);

  if (!data) return null;
  const { show, mine } = data;
  return (
    <>
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${mine ? "Your" : "A sample"} ${year} with AI as a city at night, with a gate in the middle. Taller buildings are busier weeks. ${formatInt(show.days)} active days.`}
          className="size-full"
        />
      </div>

      {/* Always here, because the canvas gives it its size. */}
      <button
        ref={gateRef}
        type="button"
        hidden={phase !== "outside"}
        onClick={onEnter}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        data-cursor="Come in"
        aria-label={countdown ? "Play the New Year countdown" : "Go through the gate into the city"}
        className="absolute left-1/2 -translate-x-1/2"
      />
      {phase === "outside" ? (
        <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-sm text-ink-soft">
          {mine ? "This is your city. " : "Sample city. "}
          {show.mode === "months" ? "Every building is a week." : "Every building is a day."}
        </p>
      ) : (
        <div className="absolute inset-x-0 top-0 z-10 h-svh max-h-full">
          <div className="absolute top-5 right-5 sm:right-8">
            <Button variant="glass" autoFocus onClick={onLeave}>
              <LogOut aria-hidden /> Leave the city
            </Button>
          </div>
          {phase === "arrived" && (
            <div
              role="status"
              className="story-in absolute inset-x-0 bottom-0 bg-linear-to-t from-night via-night/90 via-70% to-transparent px-5 pt-20 pb-8 text-center sm:pb-12"
            >
              <p className="text-[clamp(1.75rem,4vw,3rem)] leading-tight font-semibold squeeze">
                {mine ? `That was your ${year}.` : `That was a sample ${year}.`}
              </p>
              <p className="mt-2 text-lg text-ink-soft">
                {formatInt(show.days)} active days and {formatInt(show.prompts)} prompts
                {mine ? "." : ". Yours will look different."}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-4">
                <Link
                  href={mine ? "/stats" : "/connect?tool=claude-code"}
                  className={buttonVariants({ size: "lg" })}
                >
                  {mine ? "See my stats" : "Build my city"}
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

/**
 * The hero: words in the sky, the city below them, and a gate you can go
 * through. `stage` is the empty space under the words, and the skyline is
 * sized to it, so they never collide. Around New Year, the gate opens the
 * countdown, which starts from this same view.
 */
export function CityHero({
  year,
  countdown = false,
  children,
}: {
  year: number;
  countdown?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const gateRef = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<Phase>("outside");
  const [hover, setHover] = useState(false);

  useEffect(() => {
    if (countdown) router.prefetch(COUNTDOWN_PATH);
  }, [countdown, router]);

  const enter = useCallback(() => {
    if (countdown) {
      allowSound();
      return router.push(COUNTDOWN_PATH);
    }
    rootRef.current?.scrollIntoView({ block: "start" });
    setHover(false);
    setPhase(reducedMotion() ? "arrived" : "walking");
  }, [countdown, router]);
  const leave = useCallback(() => setPhase("outside"), []);
  const arrive = useCallback(() => setPhase("arrived"), []);

  useEffect(() => {
    if (phase === "outside") return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && leave();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [phase, leave]);

  const context = useMemo(() => ({ enter, countdown }), [enter, countdown]);
  return (
    <EnterContext value={context}>
      <div
        ref={rootRef}
        className="relative isolate overflow-hidden bg-night"
        data-cursor="City planner"
      >
        <div
          inert={phase !== "outside"}
          className={`transition-opacity duration-500 ${phase === "outside" ? "" : "opacity-0"}`}
        >
          {children}
          <div ref={stageRef} aria-hidden className="h-72 sm:h-[clamp(19rem,41svh,32rem)]" />
        </div>
        <Suspense>
          <CityScene
            year={year}
            phase={phase}
            hover={hover}
            countdown={countdown}
            stageRef={stageRef}
            gateRef={gateRef}
            onEnter={enter}
            onLeave={leave}
            onArrive={arrive}
            setHover={setHover}
          />
        </Suspense>
      </div>
    </EnterContext>
  );
}

/** Goes through the gate. Works anywhere inside CityHero. */
export function EnterButton() {
  const { enter, countdown } = use(EnterContext);
  return (
    <Button variant="outline" size="lg" onClick={enter}>
      {countdown ? <Play className="fill-current" aria-hidden /> : <DoorOpen aria-hidden />}
      {countdown ? "Play the countdown" : "Enter the city"}
    </Button>
  );
}
