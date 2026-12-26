import Link from "next/link";
import { cn } from "@/lib/utils";

/** The "tokai" wordmark as outlines (Space Grotesk Bold), so no font is needed. */
const WORDMARK =
  "M12.48 0.0Q10.13 0.0 8.66 -1.46Q7.2 -2.93 7.2 -5.38V-18.82H1.25V-23.81H7.2V-31.2H13.25V-23.81H19.78V-18.82H13.25V-6.43Q13.25 -4.99 14.59 -4.99H19.2V0.0Z M34.66 0.67Q31.1 0.67 28.27 -0.77Q25.44 -2.21 23.81 -4.94Q22.18 -7.68 22.18 -11.52V-12.29Q22.18 -16.13 23.81 -18.86Q25.44 -21.6 28.27 -23.04Q31.1 -24.48 34.66 -24.48Q38.21 -24.48 41.04 -23.04Q43.87 -21.6 45.5 -18.86Q47.14 -16.13 47.14 -12.29V-11.52Q47.14 -7.68 45.5 -4.94Q43.87 -2.21 41.04 -0.77Q38.21 0.67 34.66 0.67ZM34.66 -4.7Q37.44 -4.7 39.26 -6.5Q41.09 -8.3 41.09 -11.66V-12.14Q41.09 -15.5 39.29 -17.3Q37.49 -19.1 34.66 -19.1Q31.87 -19.1 30.05 -17.3Q28.22 -15.5 28.22 -12.14V-11.66Q28.22 -8.3 30.05 -6.5Q31.87 -4.7 34.66 -4.7Z M50.78 0.0V-33.6H56.83V-15.02H57.7L65.57 -23.81H73.44L62.45 -12.29L73.82 0.0H66.05L57.7 -9.46H56.83V0.0Z M83.33 0.67Q80.78 0.67 78.77 -0.22Q76.75 -1.1 75.58 -2.81Q74.4 -4.51 74.4 -6.96Q74.4 -9.41 75.58 -11.06Q76.75 -12.72 78.84 -13.56Q80.93 -14.4 83.62 -14.4H90.14V-15.74Q90.14 -17.42 89.09 -18.5Q88.03 -19.58 85.73 -19.58Q83.47 -19.58 82.37 -18.55Q81.26 -17.52 80.93 -15.89L75.36 -17.76Q75.94 -19.58 77.21 -21.1Q78.48 -22.61 80.62 -23.54Q82.75 -24.48 85.82 -24.48Q90.53 -24.48 93.26 -22.13Q96.0 -19.78 96.0 -15.31V-6.43Q96.0 -4.99 97.34 -4.99H99.26V0.0H95.23Q93.46 0.0 92.3 -0.86Q91.15 -1.73 91.15 -3.17V-3.22H90.24Q90.05 -2.64 89.38 -1.7Q88.7 -0.77 87.26 -0.05Q85.82 0.67 83.33 0.67ZM84.38 -4.22Q86.93 -4.22 88.54 -5.64Q90.14 -7.06 90.14 -9.41V-9.89H84.05Q82.37 -9.89 81.41 -9.17Q80.45 -8.45 80.45 -7.15Q80.45 -5.86 81.46 -5.04Q82.46 -4.22 84.38 -4.22Z M101.76 0.0V-23.81H107.81V0.0ZM104.78 -26.59Q103.15 -26.59 102.02 -27.65Q100.9 -28.7 100.9 -30.43Q100.9 -32.16 102.02 -33.22Q103.15 -34.27 104.78 -34.27Q106.46 -34.27 107.57 -33.22Q108.67 -32.16 108.67 -30.43Q108.67 -28.7 107.57 -27.65Q106.46 -26.59 104.78 -26.59Z";

export type LogoColors = { roof: string; beam: string; posts: string; text: string };

const ON_LIGHT: LogoColors = {
  roof: "#2B50E8",
  beam: "#F26A1B",
  posts: "#121212",
  text: "#121212",
};

/** The full logo: gate mark and wordmark. Also drawn on the share card, so it takes plain sizes. */
export function LogoArt({ height, colors = ON_LIGHT }: { height: number; colors?: LogoColors }) {
  return (
    <svg width={(height * 190) / 64} height={height} viewBox="0 0 190 64" aria-hidden>
      <path d="M3 11 Q32 17 61 11 L61 19 Q32 24.5 3 19 Z" fill={colors.roof} />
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
