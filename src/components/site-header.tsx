"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";
import { Suspense, use } from "react";
import { browser } from "react-dom";
import { Avatar } from "@/components/account/avatar";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { useAccount } from "@/lib/account";
import { ACCOUNTS_ON } from "@/lib/account-config";
import { useTokAi } from "@/lib/store";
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
  const { own, sample } = useTokAi();
  if (own.length === 0 && !sample) return <DefaultActions />;
  return (
    <Link href="/stats" className={buttonVariants({ size: "sm" })}>
      {sample && own.length === 0 ? "See the sample" : "Open my stats"}
    </Link>
  );
}

// The narrowest phones have no room for it. "Your data" links there too.
const ACCOUNT_LINK = cn(
  buttonVariants({ variant: "ghost", size: "sm" }),
  "px-2.5 max-[22rem]:hidden",
);

function LogInLink() {
  return (
    <Link href="/account" className={ACCOUNT_LINK}>
      <UserRound aria-hidden className="sm:hidden" />
      <span className="sr-only sm:not-sr-only">Log in</span>
    </Link>
  );
}

function AccountLink() {
  use(browser("Whether you're logged in lives in localStorage."));
  const account = useAccount();
  if (!account) return <LogInLink />;
  return (
    <Link href="/account" className={ACCOUNT_LINK}>
      <Avatar account={account} className="size-6 text-xs" />
      <span className="sr-only">Your account</span>
    </Link>
  );
}

export function SiteHeader({ className }: { className?: string }) {
  return (
    <header
      className={cn(
        "mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-5 sm:gap-6 sm:px-8",
        className,
      )}
    >
      <Logo />
      <nav
        aria-label="Sections"
        className="ml-auto hidden items-center gap-1 text-[15px] text-ink-soft md:flex"
      >
        <Link href="/#how" className="rounded-[4px] px-3 py-2 hover:text-ink">
          How it works
        </Link>
        <Link href="/#pick" className="rounded-[4px] px-3 py-2 hover:text-ink">
          Supported AIs
        </Link>
        <Link href="/#privacy" className="rounded-[4px] px-3 py-2 hover:text-ink">
          Privacy
        </Link>
      </nav>
      <div className="ml-auto flex items-center gap-1 sm:gap-2 md:ml-2">
        {ACCOUNTS_ON && (
          <Suspense fallback={<LogInLink />}>
            <AccountLink />
          </Suspense>
        )}
        <Suspense fallback={<DefaultActions />}>
          <Actions />
        </Suspense>
      </div>
    </header>
  );
}
