"use client";

import { Check, Copy, Terminal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CLI_COMMAND } from "@/lib/agent-prompt";
import { cn } from "@/lib/utils";

/** The command, ready to copy. */
export function CopyCommand({ className }: { className?: string }) {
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
    <div
      className={cn(
        "flex items-center gap-3 rounded-[8px] border border-line bg-night py-3 pr-3 pl-5 text-left text-white sm:pl-6",
        className,
      )}
    >
      <Terminal className="size-5 shrink-0 text-white/50 max-sm:hidden" aria-hidden />
      <code className="flex-1 font-mono text-[clamp(1rem,3vw,1.5rem)] whitespace-nowrap">
        {CLI_COMMAND}
      </code>
      <Button variant="light" onClick={copy} aria-live="polite">
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
