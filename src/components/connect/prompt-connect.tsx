"use client";

import { Check, Copy, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { parseAgentPaste, type AgentImport } from "@/lib/agent-import";
import { AGENT_OUTPUT_FILE, AGENT_PROMPTS } from "@/lib/agent-prompt";
import { formatShort } from "@/lib/dates";
import { formatCompact, formatInt } from "@/lib/format";
import { formatUsd } from "@/lib/pricing";
import { importDays } from "@/lib/store";
import type { Tool } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { DropZone } from "./drop-zone";

export function Summary({ value }: { value: AgentImport }) {
  const s = value.summary;
  const items = [
    { n: formatInt(s.days), l: s.days === 1 ? "day" : "days" },
    { n: formatInt(s.prompts), l: "prompts" },
    { n: formatCompact(s.tokens), l: "tokens" },
    s.value !== null
      ? { n: formatUsd(s.value), l: "at API prices" }
      : { n: formatInt(s.sessions), l: "sessions" },
  ];
  return (
    <div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {items.map((x) => (
          <div key={x.l}>
            <dt className="sr-only">{x.l}</dt>
            <dd>
              <span className="block text-4xl leading-none font-bold num">{x.n}</span>
              <span className="text-sm text-ink-soft">{x.l}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-ink-soft">
        {formatShort(s.first)} to {formatShort(s.last)},{" "}
        {!value.records.every((r) => r.exact)
          ? "tokens estimated from text length."
          : s.pricedDays < s.days
            ? `with full token counts for ${formatInt(s.pricedDays)} of ${formatInt(s.days)} days. Claude Code deletes its detailed logs after a while.`
            : "exact token counts."}
      </p>
    </div>
  );
}

export function PromptConnect({
  tool,
  onConnected,
}: {
  tool: Tool;
  onConnected: (v: AgentImport) => void;
}) {
  const prompt = AGENT_PROMPTS[tool.id] ?? "";
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState("");

  const result = useMemo(
    () => (text.trim() ? parseAgentPaste(text, tool.id) : null),
    [text, tool.id],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function onFile(file: File) {
    if (file.size > 20 * 1024 * 1024) {
      setText("");
      return;
    }
    setText(await file.text());
  }

  function add() {
    if (!result?.ok) return;
    importDays(result.value.records);
    onConnected(result.value);
  }

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-12">
      <section aria-labelledby="step-copy">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-full bg-ultra text-lg font-bold num text-white">
            1
          </span>
          <h2 id="step-copy" className="text-xl font-semibold">
            Copy this prompt into {tool.name}
          </h2>
        </div>
        <div className="mt-5 overflow-hidden rounded-[24px] border border-line bg-night text-white">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 py-2 pr-2 pl-5">
            <span className="text-sm text-white/60">Run it from any folder</span>
            <Button variant="light" size="sm" onClick={copy} aria-live="polite">
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied ? "Copied" : "Copy prompt"}
            </Button>
          </div>
          <pre className="max-h-80 overflow-auto p-5 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap text-white/85">
            {prompt}
          </pre>
        </div>
        <div className="mt-4 flex gap-3 rounded-[18px] bg-mint/15 p-4 text-sm leading-relaxed">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-mint" aria-hidden />
          <p>
            The prompt tells your agent to write numbers only: no messages, code or file contents.
            TokAi also rejects anything that isn&apos;t a number or a short name.
          </p>
        </div>
      </section>

      <section aria-labelledby="step-paste">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-full bg-ultra text-lg font-bold num text-white">
            2
          </span>
          <h2 id="step-paste" className="text-xl font-semibold">
            Bring back the result
          </h2>
        </div>
        <div className="mt-5 space-y-3">
          <DropZone
            compact
            title="Drop tokai-claude-code.json here"
            hint={<>Your agent saves it as {AGENT_OUTPUT_FILE}</>}
            accept=".json,application/json"
            onFile={onFile}
          />
          <label htmlFor="paste" className="block pt-2 text-sm font-medium">
            Or paste what&apos;s in the file
          </label>
          <textarea
            id="paste"
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            placeholder={`{"tokai":2,"tool":"claude-code","days":[…]}`}
            aria-invalid={result ? !result.ok : undefined}
            aria-describedby="paste-status"
            className={cn(
              "block h-28 w-full resize-y rounded-[18px] border bg-sheet p-4 font-mono text-[12.5px] leading-relaxed outline-none placeholder:text-ink-soft/60 focus-visible:border-neon",
              result && !result.ok ? "border-destructive" : "border-line",
            )}
          />
          <p className="text-xs text-ink-soft">
            On a Mac,{" "}
            <code className="rounded bg-wash px-1.5 py-0.5 font-mono">
              pbcopy &lt; {AGENT_OUTPUT_FILE}
            </code>{" "}
            copies the file for you.
          </p>
        </div>

        <div id="paste-status" aria-live="polite" className="mt-5">
          {result && !result.ok && (
            <p className="rounded-[18px] bg-destructive/8 p-4 text-sm font-medium text-destructive">
              {result.error}
            </p>
          )}
          {result?.ok && (
            <div className="rounded-[24px] border border-line bg-sheet p-6">
              <p className="mb-5 flex items-center gap-2 text-sm font-medium text-mint">
                <Check className="size-4" aria-hidden /> Looks good. Here&apos;s what TokAi found:
              </p>
              <Summary value={result.value} />
              <Button className="mt-6 w-full sm:w-auto" onClick={add}>
                Add to my stats
              </Button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function ConnectedPanel({ value, toolName }: { value: AgentImport; toolName: string }) {
  return (
    <div className="story-in rounded-[32px] bg-ultra p-8 text-white sm:p-10">
      <p className="text-sm font-medium text-white/70">Connected</p>
      <h2 className="mt-1 text-4xl leading-tight font-bold tracking-[-0.03em] squeeze sm:text-5xl">
        {toolName} is in.
      </h2>
      <div className="mt-8 [&_.text-ink-soft]:text-white/70">
        <Summary value={value} />
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/stats" className={buttonVariants({ variant: "light", size: "lg" })}>
          See my stats
        </Link>
        <Link
          href="/connect?tool=chatgpt"
          className={cn(
            buttonVariants({ size: "lg" }),
            "bg-white/12 [--edge:transparent] hover:bg-white/20 hover:[--edge:transparent]",
          )}
        >
          Connect another AI
        </Link>
      </div>
    </div>
  );
}
