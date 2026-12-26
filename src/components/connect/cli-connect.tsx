"use client";

import { Check, Copy, RefreshCw, ShieldCheck, Terminal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CLI_COMMAND } from "@/lib/agent-prompt";

const WHAT_IT_DOES = [
  "Reads Claude Code's logs and prompt history in ~/.claude on your computer",
  "Adds them up per day: prompts, tokens, models and folder names",
  "Opens your stats here, with the totals inside the link",
];

export function CliConnect() {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(CLI_COMMAND);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
      <section aria-labelledby="cli-title">
        <h2 id="cli-title" className="text-xl font-semibold">
          Run this in any terminal
        </h2>
        <div className="mt-5 flex items-center gap-3 rounded-[24px] border border-line bg-night py-3 pr-3 pl-6 text-white">
          <Terminal className="size-5 shrink-0 text-white/50" aria-hidden />
          <code className="flex-1 font-mono text-[clamp(1.1rem,3vw,1.5rem)]">{CLI_COMMAND}</code>
          <Button variant="light" onClick={copy} aria-live="polite">
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <ol className="mt-6 space-y-3">
          {WHAT_IT_DOES.map((x, i) => (
            <li key={x} className="flex gap-3 leading-relaxed">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-wash text-sm font-bold num">
                {i + 1}
              </span>
              <span className="pt-0.5">{x}</span>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-sm text-ink-soft">
          Needs Node.js 20 or newer. Takes a few seconds.
        </p>
      </section>

      <section aria-label="Privacy and refreshing" className="space-y-4 self-start">
        <div className="flex gap-3 rounded-[18px] bg-mint/15 p-5 leading-relaxed">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-mint" aria-hidden />
          <p>
            <strong className="font-semibold">No upload, no account.</strong> The totals ride in the
            part of the link after #, which browsers never send to a server. Message text, code and
            file contents never go into the output.
          </p>
        </div>
        <div className="flex gap-3 rounded-[18px] border border-line bg-sheet p-5 leading-relaxed">
          <RefreshCw className="mt-0.5 size-5 shrink-0 text-neon" aria-hidden />
          <p>
            <strong className="font-semibold">Run it again whenever you like.</strong> Your stats
            update, and days you&apos;ve already imported are never counted twice.
          </p>
        </div>
      </section>
    </div>
  );
}
