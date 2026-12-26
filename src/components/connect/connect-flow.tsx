"use client";

import { Clock } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { SampleButton } from "@/components/sample-button";
import { AccuracyBadge, ToolAvatar } from "@/components/tool-avatar";
import { buttonVariants } from "@/components/ui/button";
import type { AgentImport } from "@/lib/agent-import";
import { CLI_TOOLS } from "@/lib/agent-prompt";
import { isAvailable } from "@/lib/availability";
import { CHAT_TOOLS, CODE_TOOLS, isToolId, TOOLS, type Tool, type ToolId } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { CliConnect } from "./cli-connect";
import { ExportConnect } from "./export-connect";
import { ConnectedPanel, PromptConnect } from "./prompt-connect";

function ToolChip({ tool, selected }: { tool: Tool; selected: boolean }) {
  return (
    <Link
      href={`/connect?tool=${tool.id}`}
      scroll={false}
      replace
      aria-current={selected ? "page" : undefined}
      className={cn(
        "flex h-11 shrink-0 items-center gap-2 rounded-full border pr-4 pl-1.5 text-[15px] font-medium transition-colors",
        selected ? "border-neon bg-wash text-white" : "border-line bg-sheet hover:border-ink/40",
      )}
    >
      <ToolAvatar
        tool={tool.id}
        size="sm"
        className={cn("rounded-full", !isAvailable(tool) && !selected && "opacity-45")}
      />
      {tool.name}
      {!isAvailable(tool) && (
        <span className={cn("text-xs", selected ? "text-white/60" : "text-ink-soft")}>Soon</span>
      )}
    </Link>
  );
}

function ComingSoon({ tool }: { tool: Tool }) {
  return (
    <div className="rounded-[32px] bg-sheet p-8 sm:p-10">
      <Clock className="size-8 text-neon" aria-hidden />
      <h2 className="mt-5 max-w-xl text-4xl leading-tight font-bold tracking-[-0.03em] squeeze">
        {tool.name} is coming soon.
      </h2>
      <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">
        {tool.method === "export"
          ? `We're testing the ${tool.name} export on real files first, so we don't ship a reader that miscounts.`
          : `We're checking where ${tool.name} keeps its logs and what's in them, so every number is right before we ship the prompt.`}
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link href="/connect?tool=claude-code" replace className={buttonVariants()}>
          Connect Claude Code
        </Link>
        <SampleButton variant="outline">Explore with sample data</SampleButton>
      </div>
    </div>
  );
}

function Steps({ current }: { current: 1 | 2 | 3 }) {
  const steps = ["Pick your AI", "Connect", "See your stats"];
  return (
    <ol className="flex items-center gap-2 text-sm" aria-label="Progress">
      {steps.map((s, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "current" : "todo";
        return (
          <li
            key={s}
            className="flex items-center gap-2"
            aria-current={state === "current" ? "step" : undefined}
          >
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full text-[13px] font-bold num",
                state === "todo"
                  ? "bg-wash text-ink-soft"
                  : state === "done"
                    ? "bg-mint text-night"
                    : "bg-ultra text-white",
              )}
            >
              {n}
            </span>
            <span
              className={cn("hidden sm:inline", state === "todo" ? "text-ink-soft" : "font-medium")}
            >
              {s}
            </span>
            {n < steps.length && <span aria-hidden className="mx-1 h-px w-6 bg-line" />}
          </li>
        );
      })}
    </ol>
  );
}

export function ConnectFlow() {
  const params = useSearchParams();
  const raw = params.get("tool");
  const toolId: ToolId = isToolId(raw) ? raw : "claude-code";
  const tool = TOOLS[toolId];
  const [connected, setConnected] = useState<{ tool: ToolId; value: AgentImport } | null>(null);
  const done = connected?.tool === toolId ? connected.value : null;
  const hasCli = CLI_TOOLS.includes(toolId);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 py-2">
        <Steps current={done ? 3 : 2} />
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <ToolAvatar tool={toolId} size="lg" />
          <div>
            <h1 className="text-4xl leading-none font-bold tracking-[-0.035em] squeeze sm:text-5xl">
              Connect {tool.name}
            </h1>
            <p className="mt-2 text-ink-soft">
              {tool.method === "export"
                ? "With your official data export"
                : hasCli
                  ? "With one terminal command"
                  : "With one copy-paste prompt"}
            </p>
          </div>
        </div>
        {isAvailable(tool) && <AccuracyBadge accuracy={tool.accuracy} />}
      </div>

      <nav
        aria-label="Choose an AI"
        className="-mx-5 mt-8 overflow-x-auto px-5 pb-2 sm:mx-0 sm:px-0"
      >
        <div className="flex w-max gap-2">
          {CHAT_TOOLS.map((t) => (
            <ToolChip key={t.id} tool={t} selected={t.id === toolId} />
          ))}
          <span aria-hidden className="mx-1 w-px self-stretch bg-line" />
          {CODE_TOOLS.map((t) => (
            <ToolChip key={t.id} tool={t} selected={t.id === toolId} />
          ))}
        </div>
      </nav>

      <div className="mt-10">
        {done ? (
          <ConnectedPanel value={done} toolName={tool.name} />
        ) : !isAvailable(tool) ? (
          <ComingSoon tool={tool} />
        ) : tool.method === "export" ? (
          <ExportConnect
            key={toolId}
            tool={tool}
            onConnected={(value) => setConnected({ tool: toolId, value })}
          />
        ) : hasCli ? (
          <>
            <CliConnect />
            <details className="group mt-14 border-t border-line pt-6">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                <span
                  aria-hidden
                  className="grid size-8 place-items-center rounded-full bg-wash text-xl leading-none transition-transform group-open:rotate-45"
                >
                  +
                </span>
                Can&apos;t run commands? Use a prompt or a file instead
              </summary>
              <div className="mt-8">
                <PromptConnect
                  key={toolId}
                  tool={tool}
                  onConnected={(value) => setConnected({ tool: toolId, value })}
                />
              </div>
            </details>
          </>
        ) : (
          <PromptConnect
            key={toolId}
            tool={tool}
            onConnected={(value) => setConnected({ tool: toolId, value })}
          />
        )}
      </div>
    </div>
  );
}
