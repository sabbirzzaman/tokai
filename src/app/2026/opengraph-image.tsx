import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { LOGO_ON_DARK, LogoArt } from "@/components/logo";

/**
 * The preview shown when someone posts a countdown link. It's the same for
 * everyone: the numbers are in the part of the link the server never gets.
 */

export const alt = "2026 with AI, in 12 seconds. A New Year's countdown from TokAi.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BURSTS: [x: number, y: number, r: number, color: string, color2: string][] = [
  [110, 130, 80, "#FFC83D", "#FF4D8D"],
  [330, 80, 56, "#2BD99F", "#FFFFFF"],
  [560, 130, 70, "#8F80FF", "#FFC83D"],
  [800, 85, 64, "#FF4D8D", "#FFFFFF"],
  [1040, 150, 96, "#2BD99F", "#FFC83D"],
  [1120, 350, 60, "#FFC83D", "#8F80FF"],
  [70, 330, 50, "#8F80FF", "#2BD99F"],
];

export default async function Image() {
  const [medium, heavy] = await Promise.all(
    [500, 800].map((w) =>
      readFile(join(process.cwd(), `assets/fonts/bricolage-grotesque-latin-${w}-normal.woff`)),
    ),
  );
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-end",
        padding: "0 0 52px",
        color: "#FFFFFF",
        fontFamily: "Bricolage",
        backgroundImage: "linear-gradient(#0C0927, #251C6B)",
      }}
    >
      <svg
        width={1200}
        height={630}
        viewBox="0 0 1200 630"
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        {BURSTS.flatMap(([x, y, r, color, color2], b) =>
          Array.from({ length: 18 }, (_, i) => {
            const a = ((i + b * 0.37) / 18) * Math.PI * 2;
            const len = r * (i % 2 ? 1 : 0.82);
            return (
              <line
                key={`${b}-${i}`}
                x1={x + Math.cos(a) * len * 0.4}
                y1={y + Math.sin(a) * len * 0.4}
                x2={x + Math.cos(a) * len}
                y2={y + Math.sin(a) * len}
                stroke={i % 3 ? color : color2}
                strokeWidth={5}
                strokeLinecap="round"
              />
            );
          }),
        )}
      </svg>
      <div style={{ display: "flex", fontSize: 132, fontWeight: 800, letterSpacing: -4 }}>
        2026 with AI,
      </div>
      <div
        style={{
          display: "flex",
          marginTop: -28,
          fontSize: 132,
          fontWeight: 800,
          letterSpacing: -4,
          color: "#FFC83D",
        }}
      >
        in 12 seconds.
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 22, fontSize: 32 }}>
        <LogoArt height={44} colors={LOGO_ON_DARK} />
        <div style={{ display: "flex", opacity: 0.8 }}>Every firework is a day.</div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Bricolage", data: medium, weight: 500 },
        { name: "Bricolage", data: heavy, weight: 800 },
      ],
    },
  );
}
