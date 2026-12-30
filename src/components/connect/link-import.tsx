"use client";

import { LoaderCircle, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Skyline } from "@/components/city/skyline";
import { Button, buttonVariants } from "@/components/ui/button";
import { parseAgentJson, type AgentImport } from "@/lib/agent-import";
import { cityYear } from "@/lib/city/city";
import { allowSound } from "@/lib/countdown/sound";
import { getDemo, isDemoHash } from "@/lib/demo";
import { IMPORT_HASH_KEY } from "@/lib/payload";
import { COUNTDOWN_PATH, COUNTDOWN_YEAR, countdownSeason } from "@/lib/season";
import { importDays } from "@/lib/store";
import { TOOLS } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { Summary } from "./prompt-connect";

const PAGE = "mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8";

type State =
  | { kind: "reading" }
  | { kind: "empty" }
  | { kind: "error"; message: string }
  | { kind: "ready"; value: AgentImport };

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function gunzip(bytes: Uint8Array): Promise<string> {
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

/**
 * Reads the totals `npx tokai-cli` packed into the URL fragment. The fragment is
 * never sent to a server; we read it here, then wipe it from the address bar
 * and history.
 */
async function readFragment(): Promise<State> {
  const packed = new URLSearchParams(window.location.hash.slice(1)).get(IMPORT_HASH_KEY);
  if (!packed) return { kind: "empty" };
  window.history.replaceState(null, "", window.location.pathname);
  try {
    const json: unknown = JSON.parse(await gunzip(fromBase64Url(packed)));
    const result = parseAgentJson(json);
    return result.ok
      ? { kind: "ready", value: result.value }
      : { kind: "error", message: result.error };
  } catch {
    return {
      kind: "error",
      message:
        "This link got cut off on the way, so TokAi couldn't read it. Run npx tokai-cli --out tokai.json and drop the file instead.",
    };
  }
}

// The fragment is wiped on first read, so effects that run twice (React's
// Strict Mode in dev) must share that first read instead of starting over.
let firstRead: Promise<State> | null = null;
function readOnce(): Promise<State> {
  if (!firstRead || window.location.hash) firstRead = readFragment();
  return firstRead;
}

export function LinkImport() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "reading" });

  useEffect(() => {
    let live = true;
    const read = () => {
      if (isDemoHash(window.location.hash)) {
        getDemo();
        router.replace("/stats");
        return;
      }
      readOnce().then((s) => live && setState(s));
    };
    read();
    // A second `npx tokai-cli` link opened in a tab already on this page only
    // changes the fragment, which doesn't reload the page.
    const onHash = () => {
      if (!window.location.hash) return;
      setState({ kind: "reading" });
      read();
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      live = false;
      window.removeEventListener("hashchange", onHash);
    };
  }, [router]);

  if (state.kind === "reading") {
    return (
      <div className="flex min-h-80 flex-col items-center justify-center gap-4 text-center">
        <LoaderCircle className="size-8 animate-spin text-neon" aria-hidden />
        <p className="text-lg font-semibold">Reading your totals on this device</p>
      </div>
    );
  }

  if (state.kind !== "ready") {
    return (
      <div className={cn(PAGE, "pt-10 lg:pt-16")}>
        <h1 className="text-5xl leading-[0.95] font-bold squeeze">
          {state.kind === "empty" ? "Nothing to import here." : "That link didn't work."}
        </h1>
        <p
          role={state.kind === "error" ? "alert" : undefined}
          className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-soft"
        >
          {state.kind === "empty"
            ? "This page opens when you run npx tokai-cli in a terminal. It reads your coding agent's logs and passes the daily totals to this page inside the link."
            : state.message}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/connect?tool=claude-code" className={buttonVariants({ size: "lg" })}>
            Connect Claude Code
          </Link>
          <Link href="/stats" className={buttonVariants({ variant: "outline", size: "lg" })}>
            Go to my stats
          </Link>
        </div>
      </div>
    );
  }

  const { value } = state;
  const countdown =
    countdownSeason(new Date()) !== null &&
    value.records.some((r) => r.prompts > 0 && r.d.startsWith(`${COUNTDOWN_YEAR}-`));
  const saveAndGo = (path: string) => {
    importDays(value.records);
    firstRead = null;
    router.push(path);
  };
  const year = cityYear(value.records);
  return (
    <>
      <Skyline
        records={value.records}
        year={year}
        title={`Your ${year} is a city.`}
        className="border-y border-line"
      >
        {countdown && (
          <Button
            size="lg"
            onClick={() => {
              allowSound();
              saveAndGo(COUNTDOWN_PATH);
            }}
          >
            Save and play my {COUNTDOWN_YEAR}
          </Button>
        )}
        <Button
          size="lg"
          variant={countdown ? "outline" : "default"}
          onClick={() => saveAndGo("/stats")}
        >
          {countdown ? "Save and see my stats" : "Save to my stats"}
        </Button>
      </Skyline>
      <div className={cn(PAGE, "grid gap-10 pt-10 lg:grid-cols-[1.4fr_1fr] lg:gap-14")}>
        <section aria-labelledby="read-title">
          <h2 id="read-title" className="mb-6 text-xl font-semibold">
            Everything we read from {TOOLS[value.tool].name}
          </h2>
          <Summary value={value} />
        </section>
        <div className="self-start">
          <div className="flex gap-3 rounded-[4px] bg-mint/15 p-5 leading-relaxed">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-mint" aria-hidden />
            <p>
              It&apos;s only daily numbers, model names and folder names, and nothing is saved until
              you say so. Then it stays in this browser. Days you&apos;ve imported before are
              updated, not added twice.
            </p>
          </div>
          <Link href="/" className={cn(buttonVariants({ variant: "ghost" }), "mt-3")}>
            Don&apos;t save
          </Link>
        </div>
      </div>
    </>
  );
}
