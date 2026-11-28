"use client";

import Link from "next/link";
import { Suspense, use } from "react";
import { browser } from "react-dom";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { useTally } from "@/lib/store";
import { cn } from "@/lib/utils";

function DefaultActions() {
  return (
    <Link href="/connect" className={buttonVariants({ size: "sm" })}>
      Connect your AI
    </Link>
  );
}

function Actions() {
  use(browser("Whether you have saved stats lives in localStorage."));
  const { own, sample } = useTally();
  if (own.length === 0 && !sample) return <DefaultActions />;
  return (
    <Link href="/stats" className={buttonVariants({ size: "sm" })}>
      {sample && own.length === 0 ? "Back to the sample" : "Open my stats"}
    </Link>
  );
}

export function SiteHeader({ className }: { className?: string }) {
  return (
    <header
      className={cn(
        "mx-auto flex w-full max-w-6xl items-center gap-6 px-5 py-5 sm:px-8",
        className,
      )}
    >
      <Logo />
      <nav
        aria-label="Sections"
        className="ml-auto hidden items-center gap-1 text-[15px] text-ink-soft md:flex"
      >
        <Link href="/#how" className="rounded-full px-3 py-2 hover:text-ink">
          How it works
        </Link>
        <Link href="/#pick" className="rounded-full px-3 py-2 hover:text-ink">
          Supported AIs
        </Link>
        <Link href="/#privacy" className="rounded-full px-3 py-2 hover:text-ink">
          Privacy
        </Link>
      </nav>
      <div className="ml-auto md:ml-2">
        <Suspense fallback={<DefaultActions />}>
          <Actions />
        </Suspense>
      </div>
    </header>
  );
}
