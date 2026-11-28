import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 26" className={cn("h-6 w-7", className)} aria-hidden>
      <g strokeWidth={3.4} strokeLinecap="round">
        <line x1="5" y1="3" x2="5" y2="23" stroke="currentColor" />
        <line x1="11.5" y1="3" x2="11.5" y2="23" stroke="currentColor" />
        <line x1="18" y1="3" x2="18" y2="23" stroke="currentColor" />
        <line x1="24.5" y1="3" x2="24.5" y2="23" stroke="currentColor" />
        <line x1="1.5" y1="18" x2="28.5" y2="7" stroke="var(--color-ultra)" />
      </g>
    </svg>
  );
}

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2 rounded-full text-ink", className)}
      aria-label="Tally home"
    >
      <LogoMark />
      <span className="text-[22px] leading-none font-extrabold tracking-[-0.04em] squeeze">
        tally
      </span>
    </Link>
  );
}
