"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { Button, buttonVariants } from "@/components/ui/button";
import { checkAccount, deleteAccount, logOut, useAccount } from "@/lib/account";
import type { Account } from "@/lib/account-session";
import { useTokAi } from "@/lib/store";
import { Avatar } from "./avatar";
import { Computers } from "./computers";
import { LogInButton } from "./log-in-button";

const TITLE = "text-5xl leading-[0.95] font-bold squeeze sm:text-6xl";

function LoggedOut({ deleted }: { deleted: boolean }) {
  const stats = useTokAi().local.length > 0;
  return (
    <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
      <div>
        <h1 className={TITLE}>{deleted ? "Your account is gone." : "Log in to TokAi."}</h1>
        <p className="mt-5 mb-8 max-w-xl text-lg leading-relaxed text-ink-soft">
          {deleted
            ? `We deleted it and everything stored with it.${stats ? " The stats saved in this browser are still here." : ""}`
            : "An account is optional, and everything here works without one. It's for seeing the same stats on all your devices."}
        </p>
        {deleted ? (
          <Link href={stats ? "/stats" : "/"} className={buttonVariants({ size: "lg" })}>
            {stats ? "Go to my stats" : "Go to the start page"}
          </Link>
        ) : (
          <LogInButton />
        )}
      </div>
      {!deleted && (
        <section aria-labelledby="gets" className="self-start rounded-[8px] bg-sheet p-6 sm:p-7">
          <h2 id="gets" className="text-xl font-semibold">
            What we get from GitHub
          </h2>
          <p className="mt-3 leading-relaxed text-ink-soft">
            Your name, username, profile picture and email address. TokAi can&apos;t see your code
            or your private repositories, and can&apos;t change anything on GitHub.
          </p>
          <Link
            href="/privacy"
            className="mt-4 inline-block text-neon underline-offset-4 hover:underline"
          >
            Everything we keep, and why
          </Link>
        </section>
      )}
    </div>
  );
}

function Stored({ account }: { account: Account }) {
  const { local, computers } = useTokAi();
  const folders = computers.some((c) => c.folders);
  const rows: [string, string][] = [
    ["Name", account.name],
    [
      "GitHub username",
      account.username ? `${account.username}, with your GitHub user ID` : "None",
    ],
    ["Email address", account.email || "None"],
    ["Profile picture", account.picture ? "A link to your picture on GitHub" : "None"],
    ["Account made", new Date(account.since).toLocaleDateString("en-US", { dateStyle: "long" })],
    ["Logins", "When you logged in, from which browser and IP address"],
    ...(computers.length
      ? ([
          [
            "Daily totals",
            `Prompts, sessions, tokens, models and hours per day${folders ? ", with folder names" : ""}`,
          ],
          ["Computers", "Their names, when they last sent something, and a scrambled ID for each"],
        ] satisfies [string, string][])
      : []),
  ];
  return (
    <section aria-labelledby="stored">
      <h2 id="stored" className="text-2xl font-semibold">
        What&apos;s in your account
      </h2>
      <dl className="mt-5 divide-y divide-line border-y border-line">
        {rows.map(([name, value]) => (
          <div key={name} className="grid gap-1 py-3.5 sm:grid-cols-[12rem_1fr] sm:gap-6">
            <dt className="text-ink-soft">{name}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 max-w-xl leading-relaxed text-ink-soft">
        {computers.length
          ? "Your messages, code and files are never in it."
          : local.length
            ? "Your stats aren't in it. They're saved in this browser only."
            : "No stats are in it."}
      </p>
    </section>
  );
}

function Delete({ onDeleted }: { onDeleted: () => void }) {
  const stats = useTokAi().local.length > 0;
  const [state, setState] = useState<"idle" | "asking" | "deleting" | "failed">("idle");
  if (state === "idle") {
    return (
      <Button variant="destructive" onClick={() => setState("asking")}>
        Delete my account
      </Button>
    );
  }
  return (
    <div className="rounded-[4px] bg-destructive/8 p-5" role="alert">
      <p className="font-medium">
        {state === "failed"
          ? "Your account wasn't deleted. Check your connection and try again."
          : "Delete your account and everything stored with it? This can't be undone."}
      </p>
      {stats && <p className="mt-1 text-ink-soft">The stats saved in this browser stay.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          className="text-white [--edge:var(--color-line)] [--fill:#c22a3f] hover:[--fill:#a82236]"
          disabled={state === "deleting"}
          onClick={() => {
            setState("deleting");
            deleteAccount().then(onDeleted, () => setState("failed"));
          }}
        >
          {state === "deleting" ? "Deleting…" : "Delete my account"}
        </Button>
        <Button variant="ghost" disabled={state === "deleting"} onClick={() => setState("idle")}>
          Keep it
        </Button>
      </div>
    </div>
  );
}

function LoggedIn({ account, onDeleted }: { account: Account; onDeleted: () => void }) {
  useEffect(() => {
    // Offline is fine: what's saved here is still right.
    checkAccount().catch(() => {});
  }, []);
  return (
    <>
      <div className="flex flex-wrap items-center gap-5">
        <Avatar account={account} className="size-20 text-3xl" />
        <div className="min-w-0 flex-1 basis-40">
          <h1 className="text-4xl leading-tight font-bold squeeze break-words sm:text-5xl">
            {account.name}
          </h1>
          {account.username && <p className="mt-1 text-lg text-ink-soft">@{account.username}</p>}
        </div>
        <Button variant="outline" onClick={() => logOut()}>
          Log out
        </Button>
      </div>
      <div className="mt-12 max-w-3xl space-y-12">
        <Computers />
        <Stored account={account} />
        <Delete onDeleted={onDeleted} />
      </div>
    </>
  );
}

export function AccountPage() {
  use(browser("Whether you're logged in lives in localStorage."));
  const account = useAccount();
  const [deleted, setDeleted] = useState(false);
  return account ? (
    <LoggedIn account={account} onDeleted={() => setDeleted(true)} />
  ) : (
    <LoggedOut deleted={deleted} />
  );
}
