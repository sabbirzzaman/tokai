"use client";

import { DoorOpen, LogOut } from "lucide-react";
import Link from "next/link";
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
import { Button, buttonVariants } from "@/components/ui/button";
import { buildCity } from "@/lib/city/city";
import { APPROACH, drawScene, layout, RISE, WALK } from "@/lib/city/draw";
import { buildShow } from "@/lib/countdown/show";
import { formatInt } from "@/lib/format";
import { sampleRecords } from "@/lib/sample";
import { useTokAi } from "@/lib/store";

type Phase = "outside" | "walking" | "arrived";

const EnterContext = createContext<() => void>(() => undefined);

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The person's own city when they have one, otherwise a sample. */
function useCity(year: number) {
  const { own } = useTokAi();
  return useMemo(() => {
    const mine = buildShow(own, year);
    const show = mine ?? buildShow(sampleRecords(), year);
    return show && { show, city: buildCity(show), mine: mine !== null };
  }, [own, year]);
}

function Scene({
  year,
  phase,
  hover,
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
    let raf = 0;
    let last = 0;
    let visible = true;
    let pixel = 3;

    const draw = (time: number) => {
      const now = live.current;
      const walking = now.phase !== "outside";
      const inside = still ? whole : Math.min(whole, (time - now.entered) / 1000);
      now.invite += ((now.hover ? 1 : 0) - now.invite) * 0.2;
      drawScene(ctx, {
        w: canvas.width,
        h: canvas.height,
        view: window.innerHeight / pixel,
        stage: stage.offsetHeight / pixel,
        city,
        year,
        t: still ? RISE : (time - start) / 1000,
        inside: walking ? inside : null,
        invite: now.invite,
      });
      if (now.phase === "walking" && inside >= whole) onArrive();
    };
    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      // The walk gets every frame. Rain and traffic look fine at 24 a second.
      const every = live.current.phase === "walking" || time - start < RISE * 1000 ? 0 : 41;
      if (!visible || time - last < every) return;
      last = time;
      draw(time);
    };
    const resize = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = frame;
      const dpr = window.devicePixelRatio || 1;
      // A whole number of screen pixels per square, so squares stay even.
      const size = Math.max(1, Math.round(Math.min(3.5, Math.max(1, clientWidth / 520)) * dpr));
      pixel = size / dpr;
      canvas.width = Math.ceil(clientWidth / pixel);
      canvas.height = Math.ceil(clientHeight / pixel);
      canvas.style.width = `${canvas.width * pixel}px`;
      canvas.style.height = `${canvas.height * pixel}px`;
      const place = layout(
        canvas.width,
        canvas.height,
        stage.offsetHeight / pixel,
        city.lots.length,
      );
      const button = gateRef.current;
      if (button) {
        button.style.width = `${place.gate * 1.7 * pixel}px`;
        button.style.height = `${place.gate * 1.25 * pixel}px`;
        button.style.bottom = `${(canvas.height - place.ground - 4) * pixel}px`;
      }
      draw(performance.now());
    });
    const view = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    resize.observe(frame);
    view.observe(frame);
    if (!still) raf = requestAnimationFrame(loop);
    return () => {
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
          className="max-w-none [image-rendering:pixelated]"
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
        aria-label="Go through the gate into the city"
        className="absolute left-1/2 -translate-x-1/2"
      />
      {phase === "outside" ? (
        <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-sm text-ink-soft">
          {mine ? "This is your city. " : "Sample city. "}
          {show.mode === "months" ? "Every building is a week." : "Every building is a day."}
        </p>
      ) : (
        <div className="absolute inset-x-0 top-0 z-10 h-svh max-h-full">
          <Button
            variant="glass"
            autoFocus
            onClick={onLeave}
            className="absolute top-5 right-5 sm:right-8"
          >
            <LogOut aria-hidden /> Leave the city
          </Button>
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
 * sized to it, so they never collide.
 */
export function CityHero({ year, children }: { year: number; children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const gateRef = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<Phase>("outside");
  const [hover, setHover] = useState(false);

  const enter = useCallback(() => {
    rootRef.current?.scrollIntoView({ block: "start" });
    setHover(false);
    setPhase(reducedMotion() ? "arrived" : "walking");
  }, []);
  const leave = useCallback(() => setPhase("outside"), []);
  const arrive = useCallback(() => setPhase("arrived"), []);

  useEffect(() => {
    if (phase === "outside") return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && leave();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [phase, leave]);

  return (
    <EnterContext value={enter}>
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
          <div ref={stageRef} aria-hidden className="h-72 sm:h-[clamp(19rem,44svh,32rem)]" />
        </div>
        <Suspense>
          <Scene
            year={year}
            phase={phase}
            hover={hover}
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
  const enter = use(EnterContext);
  return (
    <Button variant="outline" size="lg" onClick={enter}>
      <DoorOpen aria-hidden /> Enter the city
    </Button>
  );
}
