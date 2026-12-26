"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { use, useEffect, useState, type ReactNode } from "react";
import { browser } from "react-dom";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAccount } from "@/lib/account";
import { clearLinkRequest, linkCode, readLinkRequest, type LinkRequest } from "@/lib/link-request";
import { errorCode } from "@/lib/sync-error";
import { LogInButton } from "./log-in-button";

function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="max-w-2xl">
      <h1 className="text-5xl leading-[0.95] font-bold squeeze">{title}</h1>
      <div className="mt-5 space-y-6 text-lg leading-relaxed text-ink-soft">{children}</div>
    </div>
  );
}

/** After approving: the terminal notices, counts and sends the first totals. */
function Connected({ id }: { id: string }) {
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    let timer: number | undefined;
    let live = true;
    const end = Date.now() + 3 * 60_000;
    const look = async () => {
      const { refresh } = await import("@/lib/sync");
      const computers = await refresh().catch(() => []);
      if (!live) return;
      if (computers.some((c) => c.id === id && c.synced)) setArrived(true);
      else if (Date.now() < end) timer = window.setTimeout(look, 3000);
    };
    look();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [id]);
  return (
    <Screen title={arrived ? "Your stats are here." : "Connected."}>
      <p role="status">
        {arrived
          ? "They're updated once a day from now on. Log in on your phone to see them there too."
          : "Your terminal is counting now. The first totals arrive in a moment."}
      </p>
      {arrived ? (
        <Link href="/stats" className={buttonVariants({ size: "lg" })}>
          See my stats
        </Link>
      ) : (
        <LoaderCircle className="size-8 animate-spin text-neon" aria-hidden />
      )}
    </Screen>
  );
}

function Approve({
  request,
  onDone,
}: {
  request: LinkRequest;
  onDone: (id: string | null) => void;
}) {
  const [name, setName] = useState(request.name);
  const [folders, setFolders] = useState(true);
  const [state, setState] = useState<"idle" | "busy" | "failed" | "used">("idle");
  return (
    <Screen title="Connect this computer?">
      <p>
        Only continue if you just ran <code className="font-mono text-ink">tokai-cli login</code>{" "}
        and your terminal shows this code:
      </p>
      <p className="font-mono text-4xl font-bold tracking-wider text-ink">{linkCode(request)}</p>
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          setState("busy");
          import("@/lib/sync")
            .then((sync) => sync.linkComputer({ ...request, name: name.trim(), folders }))
            .then(onDone, (err) => setState(errorCode(err) === "23505" ? "used" : "failed"));
        }}
      >
        <label className="block text-ink">
          <span className="text-base font-semibold">Name</span>
          <input
            required
            pattern=".*\S.*"
            maxLength={64}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-2 block h-12 w-full max-w-md rounded-[4px] border border-line bg-night px-4 outline-none focus-visible:border-neon"
          />
        </label>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 size-5 shrink-0 accent-neon"
            checked={folders}
            onChange={(e) => setFolders(e.target.checked)}
          />
          <span>
            <span className="text-ink">Include folder names</span>
            <br />
            They show your top projects. Turn this off if the names are private.
          </span>
        </label>
        <p>
          Once a day it sends its daily totals to your account: prompts, sessions, tokens, models
          and hours. Never messages, code or file contents.
        </p>
        {state === "used" && (
          <p role="alert" className="text-destructive">
            Another account already approved this link. If that wasn&apos;t you, run{" "}
            <code className="font-mono">npx tokai-cli logout</code>, then log in again.
          </p>
        )}
        {state === "failed" && (
          <p role="alert" className="text-destructive">
            That didn&apos;t work. Check your connection and try again, or run the command again.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button size="lg" type="submit" disabled={state === "busy"}>
            {state === "busy" ? "Connecting…" : "Connect"}
          </Button>
          <Button size="lg" variant="ghost" onClick={() => onDone(null)}>
            Cancel
          </Button>
        </div>
      </form>
    </Screen>
  );
}

export function LinkComputer() {
  use(browser("The request is in the address, after #."));
  const account = useAccount();
  const [request, setRequest] = useState(readLinkRequest);
  const [connected, setConnected] = useState<string | null>(null);

  useEffect(() => {
    // A new link opened in this same tab only changes the part after #.
    const onHash = () => {
      if (!window.location.hash) return;
      setConnected(null);
      setRequest(readLinkRequest());
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (connected) return <Connected id={connected} />;
  if (!request) {
    return (
      <Screen title="Nothing to connect.">
        <p>
          To connect a computer, run <code className="font-mono text-ink">npx tokai-cli login</code>{" "}
          on it. It opens this page.
        </p>
        <Link href="/account" className={buttonVariants({ variant: "outline", size: "lg" })}>
          Go to my account
        </Link>
      </Screen>
    );
  }
  if (!account) {
    return (
      <Screen title="Log in to connect this computer.">
        <p>
          Then its daily totals show up on every device where you&apos;re logged in. We get your
          name, username, picture and email address from GitHub, and can&apos;t see your code.
        </p>
        <LogInButton />
      </Screen>
    );
  }
  return (
    <Approve
      key={request.hash}
      request={request}
      onDone={(id) => {
        clearLinkRequest();
        setRequest(null);
        setConnected(id);
      }}
    />
  );
}
