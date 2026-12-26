import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Turns letters into lit glass tubes. Blurring a stroke makes it brightest
 * along its middle, so one part of that range becomes the white-hot core and
 * the rest stays colored glass. Then a tight glow, and faint light in the air.
 * `size` is about a quarter of the stroke's width.
 */
export function Tube({
  id,
  size,
  color = "#ff2b84",
}: {
  id: string;
  size: number;
  color?: string;
}) {
  return (
    <filter id={id} x="-30%" y="-60%" width="160%" height="220%" colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation={size} result="round" />
      <feComponentTransfer in="round" result="middle">
        <feFuncA type="linear" slope="4.2" intercept="-3" />
      </feComponentTransfer>
      <feFlood floodColor="#fff3f9" />
      <feComposite in2="middle" operator="in" result="core" />
      <feFlood floodColor={color} />
      <feComposite in2="SourceAlpha" operator="in" result="glass" />
      <feGaussianBlur in="glass" stdDeviation={size * 1.4} result="near" />
      <feGaussianBlur in="glass" stdDeviation={size * 7} result="air" />
      <feComponentTransfer in="air" result="faint">
        <feFuncA type="linear" slope="0.75" />
      </feComponentTransfer>
      <feMerge>
        <feMergeNode in="faint" />
        <feMergeNode in="near" />
        <feMergeNode in="glass" />
        <feMergeNode in="core" />
      </feMerge>
    </filter>
  );
}

/** The one key phrase on a screen, as a neon sign. */
export function NeonSign({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <Tube id="tube-small" size={1.9} />
        <Tube id="tube-large" size={3.1} />
      </svg>
      <span
        className={cn(
          "mx-auto mt-1 block w-fit neon-sign pb-3 text-[1.65em] leading-[1.05]",
          className,
        )}
      >
        {children}
      </span>
    </>
  );
}
