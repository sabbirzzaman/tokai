import type { Metadata } from "next";
import { LinkImport } from "@/components/connect/link-import";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Import your totals",
  robots: { index: false },
};

export default function ImportPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-10 pb-24 sm:px-8 lg:pt-16">
        <LinkImport />
      </main>
    </>
  );
}
