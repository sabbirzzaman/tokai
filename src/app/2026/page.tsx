import type { Metadata } from "next";
import { Suspense } from "react";
import { YearPage } from "@/components/countdown/year-page";

export const metadata: Metadata = {
  title: "2026 with AI, in 12 seconds",
  description:
    "A New Year's countdown made from a year of AI: a dark city gets its power back, a month every second, and every active day ends as a beam of light.",
};

export default function CountdownPage() {
  return (
    <Suspense fallback={<main className="h-dvh bg-night" />}>
      <YearPage />
    </Suspense>
  );
}
