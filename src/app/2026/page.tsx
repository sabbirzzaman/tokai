import type { Metadata } from "next";
import { Suspense } from "react";
import { YearPage } from "@/components/countdown/year-page";

export const metadata: Metadata = {
  title: "2026 with AI, in 12 seconds",
  description:
    "A New Year's countdown made from a year of AI: every second is a month, every firework is a day.",
};

export default function CountdownPage() {
  return (
    <Suspense fallback={<main className="h-dvh bg-[#251C6B]" />}>
      <YearPage />
    </Suspense>
  );
}
