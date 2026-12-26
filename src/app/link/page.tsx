import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LinkComputer } from "@/components/account/link-computer";
import { SiteHeader } from "@/components/site-header";
import { ACCOUNTS_ON } from "@/lib/account-config";

export const metadata: Metadata = {
  title: "Connect a computer",
  robots: { index: false },
};

export default function Page() {
  if (!ACCOUNTS_ON) notFound();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-10 pb-24 sm:px-8 lg:pt-16">
        <Suspense fallback={<div className="min-h-[60vh]" />}>
          <LinkComputer />
        </Suspense>
      </main>
    </>
  );
}
