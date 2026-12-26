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
      <main className="flex-1">
        <LinkImport />
      </main>
    </>
  );
}
