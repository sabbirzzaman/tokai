import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export type TallyMark = { color: string; title?: string };

/** Stable "hand-drawn" wobble for stroke i. */
function wobble(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return Math.round((x - Math.floor(x) - 0.5) * 100) / 100;
}

type Props = {
  marks: TallyMark[];
  label: string;
  /** Draw the strokes in on mount. Ignored with reduced motion. */
  animate?: boolean;
  /** Total time for the whole drawing, so a year doesn't take a minute. */
  duration?: number;
  className?: string;
  groupClassName?: string;
  strokeWidth?: number;
};

/**
 * Days counted the way people have always counted: four strokes and a slash.
 * Each stroke is one active day, colored by the AI used most that day.
 */
export function Tally({
  marks,
  label,
  animate = false,
  duration = 1400,
  className,
  groupClassName = "h-12 w-11",
  strokeWidth = 5.5,
}: Props) {
  const groups: TallyMark[][] = [];
  for (let i = 0; i < marks.length; i += 5) groups.push(marks.slice(i, i + 5));
  const step = marks.length ? Math.min(70, duration / marks.length) : 0;

  return (
    <div role="img" aria-label={label} className={cn("flex flex-wrap gap-x-3 gap-y-2", className)}>
      {groups.map((group, g) => (
        <svg
          key={g}
          viewBox="0 0 52 56"
          className={cn("shrink-0 overflow-visible", groupClassName)}
          aria-hidden
        >
          {group.map((mark, j) => {
            const i = g * 5 + j;
            const style: CSSProperties | undefined = animate
              ? { animationDelay: `${Math.round(i * step)}ms` }
              : undefined;
            const common = {
              stroke: mark.color,
              strokeWidth,
              strokeLinecap: "round" as const,
              pathLength: 1,
              className: animate ? "tally-stroke" : undefined,
              style,
            };
            if (j === 4) {
              return (
                <line
                  key={j}
                  x1={1 + wobble(i, 1) * 3}
                  y1={41 + wobble(i, 2) * 4}
                  x2={51 + wobble(i, 3) * 3}
                  y2={13 + wobble(i, 4) * 4}
                  {...common}
                >
                  {mark.title && <title>{mark.title}</title>}
                </line>
              );
            }
            const x = 8 + j * 11;
            return (
              <line
                key={j}
                x1={x + wobble(i, 5) * 2.5}
                y1={5 + wobble(i, 6) * 4}
                x2={x + wobble(i, 7) * 3}
                y2={51 + wobble(i, 8) * 4}
                {...common}
              >
                {mark.title && <title>{mark.title}</title>}
              </line>
            );
          })}
        </svg>
      ))}
    </div>
  );
}
