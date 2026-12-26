"use client";

import { useEffect, useRef, useState } from "react";
import { useTokAi } from "@/lib/store";

const COLORS = ["#0f8a62", "#2563eb", "#9333ea", "#c0267e", "#b4530b"];

const colorFor = (label: string) =>
  COLORS[[...label].reduce((n, ch) => n + ch.charCodeAt(0), 0) % COLORS.length];

/**
 * A name tag that trails the mouse. Visitors get a name from the section
 * they're in (`data-cursor`); people with their own stats get their AI
 * personality. `data-cursor-off` hides it, so nothing floats over a show.
 */
export function CursorTag() {
  const { own } = useTokAi();
  const ref = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<string | null>(null);
  const [personality, setPersonality] = useState<string | null>(null);
  const label = section === null ? null : personality || section || null;

  useEffect(() => {
    let live = true;
    // Loaded only for people with stats, to keep other pages light.
    const load = own.length
      ? import("@/lib/stats").then((m) => m.computeStats(own, "year", 0).archetype?.name ?? null)
      : Promise.resolve(null);
    load.then((name) => live && setPersonality(name));
    return () => {
      live = false;
    };
  }, [own]);

  useEffect(() => {
    const mouse = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let raf = 0;
    let x = 0;
    let y = 0;
    let tx = 0;
    let ty = 0;
    let seen = false;

    const step = () => {
      x += (tx - x) * 0.18;
      y += (ty - y) * 0.18;
      const settled = Math.abs(tx - x) + Math.abs(ty - y) < 0.3;
      // Flips to the left near the right edge, so it never runs off the page.
      const el = ref.current;
      if (el) {
        const flip = tx + 40 + el.offsetWidth > window.innerWidth;
        el.style.transform = `translate(${x + (flip ? -el.offsetWidth - 8 : 20)}px, ${y + 22}px)`;
      }
      raf = settled ? 0 : requestAnimationFrame(step);
    };
    const move = (e: PointerEvent) => {
      if (!mouse.matches || e.pointerType !== "mouse") return;
      tx = e.clientX;
      ty = e.clientY;
      if (!seen) {
        seen = true;
        x = tx;
        y = ty;
      }
      const at = e.target instanceof Element ? e.target : null;
      const off = at?.closest(
        "[data-cursor-off], input:not([type=radio]):not([type=checkbox]), textarea",
      );
      setSection(off ? null : (at?.closest("[data-cursor]")?.getAttribute("data-cursor") ?? ""));
      if (!raf) raf = requestAnimationFrame(step);
    };
    const leave = () => setSection(null);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-100 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap text-white transition-[opacity,background-color] duration-200"
      style={{ opacity: label ? 1 : 0, background: colorFor(label ?? "") }}
    >
      {label}
    </div>
  );
}
