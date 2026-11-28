import type { Metadata } from "next";
import { Suspense } from "react";
import { Dashboard } from "@/components/stats/dashboard";

export const metadata: Metadata = {
  title: "Your stats",
};

function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-5 py-32 text-ink-soft">
      Counting…
    </div>
  );
}

export default function StatsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard />
    </Suspense>
  );
}
