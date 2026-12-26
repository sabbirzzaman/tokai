import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { CARD_FORMATS, cardData, parseCardQuery, type CardTheme } from "@/lib/card";
import { formatHour } from "@/lib/dates";
import { formatCompact, formatInt } from "@/lib/format";
import { formatUsd } from "@/lib/pricing";
import { SAMPLE_PLAN, sampleRecords } from "@/lib/sample";
import { computeStats } from "@/lib/stats";
import { TOOLS } from "@/lib/tools";

/**
 * Renders the share card PNG from aggregate numbers in the query string.
 * No content reaches this route: see `cardData` for what's allowed in.
 */

const fonts = Promise.all([
  readFile(join(process.cwd(), "assets/fonts/bricolage-grotesque-latin-500-normal.woff")),
  readFile(join(process.cwd(), "assets/fonts/bricolage-grotesque-latin-800-normal.woff")),
]);

const THEMES: Record<
  CardTheme,
  { bg: string; fg: string; soft: string; accent: string; slash: string }
> = {
  ultra: {
    bg: "#3D2BFF",
    fg: "#FFFFFF",
    soft: "rgba(255,255,255,0.72)",
    accent: "#FFC83D",
    slash: "#FFC83D",
  },
  pop: {
    bg: "#FF4D8D",
    fg: "#191541",
    soft: "rgba(25,21,65,0.72)",
    accent: "#FFFFFF",
    slash: "#FFFFFF",
  },
  sun: {
    bg: "#FFC83D",
    fg: "#191541",
    soft: "rgba(25,21,65,0.7)",
    accent: "#3D2BFF",
    slash: "#3D2BFF",
  },
  ink: {
    bg: "#191541",
    fg: "#FFFFFF",
    soft: "rgba(255,255,255,0.7)",
    accent: "#2BD99F",
    slash: "#2BD99F",
  },
};

function TallyRow({
  count,
  fg,
  slash,
  size,
}: {
  count: number;
  fg: string;
  slash: string;
  size: number;
}) {
  const groups = Math.ceil(count / 5);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: size * 0.32 }}>
      {Array.from({ length: groups }, (_, g) => {
        const n = Math.min(5, count - g * 5);
        return (
          <svg key={g} width={size} height={size * 1.08} viewBox="0 0 52 56">
            {Array.from({ length: Math.min(n, 4) }, (_, j) => (
              <line
                key={j}
                x1={8 + j * 11}
                y1={5}
                x2={8 + j * 11}
                y2={51}
                stroke={fg}
                strokeWidth={5.5}
                strokeLinecap="round"
              />
            ))}
            {n === 5 && (
              <line
                x1={1}
                y1={41}
                x2={51}
                y2={13}
                stroke={slash}
                strokeWidth={5.5}
                strokeLinecap="round"
              />
            )}
          </svg>
        );
      })}
    </div>
  );
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const parsed = parseCardQuery(q);
  const { theme, format } = parsed;
  let { data } = parsed;

  // The landing page shows a sample card without passing numbers.
  if (q.get("sample") === "1" && !q.has("a")) {
    data = cardData(computeStats(sampleRecords(), "month", 0), {
      tokens: true,
      sample: true,
      plan: SAMPLE_PLAN,
    });
  }

  const { w, h } = CARD_FORMATS[format];
  const c = THEMES[theme];
  const story = format === "story";
  const [regular, bold] = await fonts;

  // With a dollar value, money is the headline and active days join the stats.
  const money = data.value !== null;
  const usd = money ? formatUsd(data.value!) : "";
  const moneySize = (story ? 1.2 : 1) * (usd.length <= 4 ? 300 : usd.length <= 6 ? 240 : 190);
  const multiple = money && data.planCost ? data.value! / data.planCost : null;

  const stats = [
    ...(money ? [{ n: `${data.active}/${data.of}`, l: "days active" }] : []),
    { n: formatInt(data.prompts), l: "prompts" },
    { n: `${data.streak}`, l: "day streak" },
    ...(data.peakHour !== null ? [{ n: formatHour(data.peakHour), l: "peak hour" }] : []),
    ...(data.tokens !== null ? [{ n: formatCompact(data.tokens), l: "tokens" }] : []),
  ].slice(0, 4);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: c.bg,
        color: c.fg,
        padding: story ? "110px 84px" : "76px 80px",
        fontFamily: "Bricolage",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <svg width="46" height="40" viewBox="0 0 30 26">
            {[5, 11.5, 18, 24.5].map((x) => (
              <line
                key={x}
                x1={x}
                y1={3}
                x2={x}
                y2={23}
                stroke={c.fg}
                strokeWidth={3.4}
                strokeLinecap="round"
              />
            ))}
            <line
              x1={1.5}
              y1={18}
              x2={28.5}
              y2={7}
              stroke={c.slash}
              strokeWidth={3.4}
              strokeLinecap="round"
            />
          </svg>
          <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: -1.5 }}>tally</span>
        </div>
        <span style={{ fontSize: 34, color: c.soft }}>{data.title}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        <span
          style={{ fontSize: story ? 76 : 64, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1 }}
        >
          {data.heading}
        </span>
        {money ? (
          <div style={{ display: "flex", flexDirection: "column", marginTop: story ? 60 : 52 }}>
            <span
              style={{
                fontSize: moneySize,
                fontWeight: 800,
                lineHeight: 0.8,
                letterSpacing: -moneySize * 0.05,
              }}
            >
              {usd}
            </span>
            <span style={{ fontSize: 44, color: c.soft, marginTop: 30 }}>
              of AI coding at API prices
            </span>
            {multiple !== null && (
              <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 30 }}>
                <span
                  style={{
                    display: "flex",
                    background: c.accent,
                    color: c.bg,
                    borderRadius: 999,
                    padding: "6px 30px 10px",
                    fontSize: 72,
                    fontWeight: 800,
                    letterSpacing: -2,
                  }}
                >
                  {`${multiple >= 10 ? Math.round(multiple) : multiple.toFixed(1)}×`}
                </span>
                <span style={{ fontSize: 44, lineHeight: 1.1 }}>
                  {`what I paid (${formatUsd(data.planCost!)})`}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                gap: 28,
                marginTop: story ? 60 : 36,
              }}
            >
              <span
                style={{
                  fontSize: story ? 400 : 330,
                  fontWeight: 800,
                  lineHeight: 0.8,
                  letterSpacing: -18,
                }}
              >
                {data.active}
              </span>
              <span
                style={{
                  display: "flex",
                  flexDirection: "column",
                  fontSize: 44,
                  lineHeight: 1.1,
                  color: c.soft,
                  paddingBottom: 8,
                }}
              >
                <span>active days</span>
                <span>out of {data.of}</span>
              </span>
            </div>
            {data.active > 0 && data.active <= 35 && (
              <div style={{ display: "flex", marginTop: story ? 70 : 44 }}>
                <TallyRow count={data.active} fg={c.fg} slash={c.slash} size={story ? 92 : 78} />
              </div>
            )}
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: story ? 56 : 40 }}>
        <div style={{ display: "flex", flexWrap: "wrap", rowGap: 28 }}>
          {stats.map((s) => (
            <div key={s.l} style={{ display: "flex", flexDirection: "column", width: "50%" }}>
              <span style={{ fontSize: 76, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1 }}>
                {s.n}
              </span>
              <span style={{ fontSize: 32, color: c.soft, marginTop: 6 }}>{s.l}</span>
            </div>
          ))}
        </div>

        {data.split.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div
              style={{
                display: "flex",
                gap: 8,
                background: "#FFFFFF",
                borderRadius: 999,
                padding: 8,
                height: 44,
              }}
            >
              {data.split.map((s) => (
                <div
                  key={s.tool}
                  style={{
                    display: "flex",
                    flexGrow: Math.max(s.share, 0.04),
                    background: TOOLS[s.tool].color,
                    borderRadius: 999,
                  }}
                />
              ))}
            </div>
            <div style={{ display: "flex", gap: 34, fontSize: 30, color: c.soft }}>
              {data.split.map((s) => (
                <span key={s.tool} style={{ display: "flex" }}>
                  {TOOLS[s.tool].name} {Math.round(s.share * 100)}%
                </span>
              ))}
            </div>
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            borderTop: `3px solid ${c.soft}`,
            paddingTop: 30,
          }}
        >
          <span style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1.2, color: c.accent }}>
            {data.archetype ?? "Counted with Tally"}
          </span>
          <span style={{ fontSize: 28, color: c.soft }}>
            {data.sample ? "Sample data" : "tally"}
          </span>
        </div>
      </div>
    </div>,
    {
      width: w,
      height: h,
      fonts: [
        { name: "Bricolage", data: regular, weight: 500, style: "normal" },
        { name: "Bricolage", data: bold, weight: 800, style: "normal" },
      ],
      headers: {
        "Cache-Control": q.has("a")
          ? "public, max-age=31536000, immutable"
          : "public, max-age=3600",
      },
    },
  );
}
