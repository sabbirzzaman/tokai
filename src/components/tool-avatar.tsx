import { cn } from "@/lib/utils";
import { TOOLS, type ToolId } from "@/lib/tools";

/** AI brands appear as initials in their series color, never as logos. */
export function ToolAvatar({
  tool,
  size = "md",
  className,
}: {
  tool: ToolId;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const t = TOOLS[tool];
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid shrink-0 place-items-center font-bold tracking-[-0.02em] squeeze",
        size === "sm" && "size-6 rounded-[7px] text-[10px]",
        size === "md" && "size-9 rounded-[10px] text-[13px]",
        size === "lg" && "size-12 rounded-[14px] text-base",
        className,
      )}
      style={{ backgroundColor: t.color, color: t.onColor }}
    >
      {t.initials}
    </span>
  );
}

export function AccuracyBadge({ accuracy }: { accuracy: "exact" | "estimated" | "partial" }) {
  const label = accuracy === "exact" ? "Exact" : accuracy === "estimated" ? "Estimated" : "Partial";
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium",
        accuracy === "exact" ? "bg-mint/15 text-mint" : "bg-wash text-ink-soft",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          accuracy === "exact" ? "bg-mint" : "border border-current bg-transparent",
        )}
      />
      {label}
    </span>
  );
}
