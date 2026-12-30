"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { firstView, useShownPersonality } from "@/lib/personality";
import { useTokAi } from "@/lib/store";

const COLORS = ["#2be5a0", "#2fe6ff", "#ffc83d", "#ff6cab", "#ff9a5c"];

const colorFor = (label: string) =>
  COLORS[[...label].reduce((n, ch) => n + ch.charCodeAt(0), 0) % COLORS.length];

/**
 * A name tag that trails the mouse. Visitors get a name from the section
 * they're in (`data-cursor`); people with their own stats get their AI
 * personality: the one on the stats page while that's open, and elsewhere the
 * one it opens on. `data-cursor-off` hides it, so nothing floats over a show.
 */
export function CursorTag() {
  const { own, demo } = useTokAi();
  const shown = useShownPersonality();
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  // The page is kept with it: a new page can open under a mouse that stays still.
  const [spot, setSpot] = useState<{ path: string; section: string } | null>(null);
  const [first, setFirst] = useState<string | null>(null);
  const personality = shown === undefined ? first : shown;
  const label = spot?.path === path ? personality || spot.section || null : null;

  useEffect(() => {
    let live = true;
    // Loaded only for people with stats, to keep other pages light.
    const { period, offset } = firstView(demo);
    const load = own.length
      ? import("@/lib/stats").then(
          (m) => m.computeStats(own, period, offset).archetype?.name ?? null,
        )
      : Promise.resolve(null);
    load.then((name) => live && setFirst(name));
    return () => {
      live = false;
    };
  }, [own, demo]);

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
      x += (tx - x) * 0.42;
      y += (ty - y) * 0.42;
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
      const section = at?.closest("[data-cursor]")?.getAttribute("data-cursor") ?? "";
      const { pathname } = window.location;
      setSpot((was) => {
        if (off) return null;
        const same = was?.section === section && was.path === pathname;
        return same ? was : { path: pathname, section };
      });
      if (!raf) raf = requestAnimationFrame(step);
    };
    const leave = () => setSpot(null);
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
      className="pointer-events-none fixed top-0 left-0 z-100 px-2 py-1 text-xs font-semibold whitespace-nowrap text-night transition-[opacity,background-color] duration-200"
      style={{ opacity: label ? 1 : 0, background: colorFor(label ?? "") }}
    >
      {label}
    </div>
  );
}
