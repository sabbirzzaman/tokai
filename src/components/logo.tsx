import Link from "next/link";
import { ROOF, WORDMARK } from "@/lib/brand";
import { cn } from "@/lib/utils";

export type LogoColors = { roof: string; beam: string; posts: string; text: string };

const ON_LIGHT: LogoColors = {
  roof: "#2B50E8",
  beam: "#F26A1B",
  posts: "#121212",
  text: "#121212",
};

export const LOGO_ON_DARK: LogoColors = {
  roof: "#6E8BFF",
  beam: "#F26A1B",
  posts: "#FFFFFF",
  text: "#FFFFFF",
};

/** The full logo: gate mark and wordmark. Also drawn on the share card, so it takes plain sizes. */
export function LogoArt({ height, colors = ON_LIGHT }: { height: number; colors?: LogoColors }) {
  return (
    <svg width={(height * 190) / 64} height={height} viewBox="0 0 190 64" aria-hidden>
      <path d={ROOF} fill={colors.roof} />
      <rect x="11" y="28" width="42" height="6" rx="1.5" fill={colors.beam} />
      <rect x="16" y="19" width="8" height="40" rx="2" fill={colors.posts} />
      <rect x="40" y="19" width="8" height="40" rx="2" fill={colors.posts} />
      <path transform="translate(77,50)" d={WORDMARK} fill={colors.text} />
    </svg>
  );
}

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center rounded-lg", className)}
      aria-label="TokAi home"
    >
      <LogoArt height={36} />
    </Link>
  );
}
