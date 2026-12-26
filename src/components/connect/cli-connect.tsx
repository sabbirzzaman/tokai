import { RefreshCw, ShieldCheck } from "lucide-react";
import { CopyCommand } from "@/components/copy-command";

const WHAT_IT_DOES = [
  "Reads Claude Code's logs and prompt history in ~/.claude on your computer",
  "Adds them up per day: prompts, tokens, models and folder names",
  "Opens your stats here, with the totals inside the link",
];

export function CliConnect() {
  return (
    <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
      <section aria-labelledby="cli-title">
        <h2 id="cli-title" className="text-xl font-semibold">
          Run this in any terminal
        </h2>
        <CopyCommand className="mt-5" />
        <ol className="mt-6 space-y-3">
          {WHAT_IT_DOES.map((x, i) => (
            <li key={x} className="flex gap-3 leading-relaxed">
              <span className="grid size-7 shrink-0 place-items-center rounded-[4px] bg-wash text-sm font-bold num">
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
        <div className="flex gap-3 rounded-[4px] bg-mint/15 p-5 leading-relaxed">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-mint" aria-hidden />
          <p>
            <strong className="font-semibold">No upload, no account.</strong> The totals ride in the
            part of the link after #, which browsers never send to a server. Message text, code and
            file contents never go into the output.
          </p>
        </div>
        <div className="flex gap-3 rounded-[4px] border border-line bg-sheet p-5 leading-relaxed">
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
