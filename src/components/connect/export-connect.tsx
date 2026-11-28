"use client";

import { Info, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SampleButton } from "@/components/sample-button";
import { buttonVariants } from "@/components/ui/button";
import { EXPORT_STEPS, type Tool } from "@/lib/tools";
import { DropZone } from "./drop-zone";

type State =
  { kind: "idle" } | { kind: "reading" } | { kind: "pending" } | { kind: "error"; message: string };

const MAX_BYTES = 2 * 1024 * 1024 * 1024;

export function ExportConnect({ tool }: { tool: Tool }) {
  const guide = EXPORT_STEPS[tool.id];
  const [state, setState] = useState<State>({ kind: "idle" });

  function onFile(file: File) {
    const name = file.name.toLowerCase();
    if (!name.endsWith(".zip") && !name.endsWith(".json")) {
      setState({
        kind: "error",
        message: "That isn't a .zip or .json file. Drop the export zip as you downloaded it.",
      });
      return;
    }
    if (file.size > MAX_BYTES) {
      setState({
        kind: "error",
        message:
          "That file is over 2 GB, which is bigger than any export we've seen. Check it's the right file.",
      });
      return;
    }
    setState({ kind: "reading" });
    // The parser ships once it's been tested against a real export (see
    // CLAUDE.md, "verify every format"). Until then, say so plainly.
    window.setTimeout(() => setState({ kind: "pending" }), 700);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12">
      <div>
        <h2 className="text-xl font-semibold">Get your export</h2>
        <ol className="mt-5 space-y-5">
          {guide?.steps.map((step, i) => (
            <li key={step} className="flex gap-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-lg font-bold num text-white">
                {i + 1}
              </span>
              <p className="pt-1.5 leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex gap-3 rounded-[18px] bg-wash p-4 text-sm leading-relaxed text-ink-soft">
          <Info className="mt-0.5 size-4 shrink-0 text-ink" aria-hidden />
          <p>
            Exports include timestamps but no token counts, so {tool.name} tokens are estimated at
            about four characters per token. Real usage is higher, because each reply re-reads the
            whole conversation.
          </p>
        </div>
      </div>

      <div aria-live="polite">
        {state.kind === "reading" ? (
          <div className="flex min-h-80 flex-col items-center justify-center gap-4 rounded-[24px] bg-sheet text-center">
            <LoaderCircle className="size-8 animate-spin text-ultra" aria-hidden />
            <p className="text-lg font-semibold">Reading it on this device</p>
            <p className="text-sm text-ink-soft">Nothing is uploaded.</p>
          </div>
        ) : state.kind === "pending" ? (
          <div className="flex min-h-80 flex-col justify-center rounded-[24px] bg-sheet p-8">
            <p className="text-sm font-medium text-ink-soft">Nothing was saved</p>
            <h3 className="mt-2 text-3xl leading-tight font-bold tracking-[-0.03em] squeeze">
              The {tool.name} reader isn&apos;t switched on yet.
            </h3>
            <p className="mt-3 max-w-md leading-relaxed text-ink-soft">
              Export formats change without notice, so we only ship a reader after testing it on a
              real export. This one is still being tested. Explore the dashboard with sample data in
              the meantime, or connect Claude Code, which works today.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <SampleButton>Explore with sample data</SampleButton>
              <Link
                href="/connect?tool=claude-code"
                className={buttonVariants({ variant: "outline" })}
              >
                Connect Claude Code
              </Link>
            </div>
          </div>
        ) : (
          <>
            <DropZone
              title={`Drop your ${tool.name} export here`}
              hint={
                <>
                  The .zip as downloaded, or the {guide?.file} inside it. Read on this device, never
                  uploaded.
                </>
              }
              accept=".zip,.json,application/zip,application/json"
              onFile={onFile}
            />
            {state.kind === "error" && (
              <p role="alert" className="mt-3 text-sm font-medium text-destructive">
                {state.message}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
