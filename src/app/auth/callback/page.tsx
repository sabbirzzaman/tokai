import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FinishLogIn } from "@/components/account/finish-log-in";
import { SiteHeader } from "@/components/site-header";
import { ACCOUNTS_ON } from "@/lib/account-config";

export const metadata: Metadata = {
  title: "Logging in",
  robots: { index: false },
};

export default function Page() {
  if (!ACCOUNTS_ON) notFound();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-10 pb-24 sm:px-8 lg:pt-16">
        <FinishLogIn />
      </main>
    </>
  );
}
