import type { Metadata } from "next";
import { Suspense } from "react";
import { ConnectFlow } from "@/components/connect/connect-flow";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Connect your AI",
};

export default function ConnectPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <Suspense fallback={<div className="mx-auto min-h-[60vh] w-full max-w-6xl px-5 sm:px-8" />}>
          <ConnectFlow />
        </Suspense>
      </main>
    </>
  );
}
