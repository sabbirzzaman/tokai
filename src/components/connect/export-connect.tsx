"use client";

import { Check, Info } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { summarize, type AgentImport } from "@/lib/agent-import";
import type { ExportReply, ExportRequest } from "@/lib/chat/protocol";
import { importDays } from "@/lib/store";
import { EXPORT_STEPS, type Tool } from "@/lib/tools";
import { DropZone } from "./drop-zone";
import { Summary } from "./prompt-connect";

type State =
  | { kind: "idle" }
  | { kind: "reading"; pct: number }
  | { kind: "ready"; value: AgentImport }
  | { kind: "error"; message: string };

const MAX_BYTES = 4 * 1024 * 1024 * 1024;

export function ExportConnect({
  tool,
  onConnected,
}: {
  tool: Tool;
  onConnected: (v: AgentImport) => void;
}) {
  const guide = EXPORT_STEPS[tool.id];
  const [state, setState] = useState<State>({ kind: "idle" });
  const worker = useRef<Worker | null>(null);

  useEffect(() => () => worker.current?.terminate(), []);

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
          "That file is over 4 GB, which is bigger than any export we've seen. Check it's the right file.",
      });
      return;
    }

    worker.current?.terminate();
    const w = new Worker(new URL("../../workers/export.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    setState({ kind: "reading", pct: 0 });

    w.onmessage = (e: MessageEvent<ExportReply>) => {
      const reply = e.data;
      if (reply.type === "progress") {
        setState({ kind: "reading", pct: Math.round((reply.read / reply.total) * 100) });
        return;
      }
      w.terminate();
      worker.current = null;
      if (reply.type === "error") setState({ kind: "error", message: reply.message });
      else
        setState({
          kind: "ready",
          value: { tool: tool.id, records: reply.records, summary: summarize(reply.records) },
        });
    };
    w.onerror = () => {
      w.terminate();
      setState({ kind: "error", message: "The file couldn't be read in this browser." });
    };

    const request: ExportRequest = {
      file,
      tool: tool.id,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
    w.postMessage(request);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12">
      <div>
        <h2 className="text-xl font-semibold">Get your export</h2>
        <ol className="mt-5 space-y-5">
          {guide?.steps.map((step, i) => (
            <li key={step} className="flex gap-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-[4px] border-2 border-neon text-lg font-bold num text-neon">
                {i + 1}
              </span>
              <p className="pt-1.5 leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex gap-3 rounded-[4px] bg-wash p-4 text-sm leading-relaxed text-ink-soft">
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
          <div className="flex min-h-80 flex-col justify-center rounded-[8px] bg-sheet p-8">
            <p className="text-lg font-semibold">Reading it on this device</p>
            <div
              className="mt-5 h-3 overflow-hidden rounded-full bg-wash"
              role="progressbar"
              aria-label="Reading the export"
              aria-valuenow={state.pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-ultra transition-[width] duration-300"
                style={{ width: `${Math.max(3, state.pct)}%` }}
              />
            </div>
            <p className="mt-3 text-sm text-ink-soft">
              {state.pct}%. Nothing is uploaded. Big exports take a minute.
            </p>
          </div>
        ) : state.kind === "ready" ? (
          <div className="rounded-[8px] border border-line bg-sheet p-6">
            <p className="mb-5 flex items-center gap-2 text-sm font-medium text-mint">
              <Check className="size-4" aria-hidden /> Read on this device. Here&apos;s what TokAi
              found:
            </p>
            <Summary value={state.value} />
            <p className="mt-4 text-sm leading-relaxed text-ink-soft">
              TokAi keeps daily counts and chat titles in this browser. Your messages were only
              measured, never saved.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                onClick={() => {
                  importDays(state.value.records);
                  onConnected(state.value);
                }}
              >
                Add to my stats
              </Button>
              <Button variant="outline" onClick={() => setState({ kind: "idle" })}>
                Choose another file
              </Button>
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
