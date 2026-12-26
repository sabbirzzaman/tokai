"use client";

import { Laptop } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useTokAi } from "@/lib/store";
import type { Computer } from "@/lib/synced";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { dateStyle: "medium" });

function Row({ computer }: { computer: Computer }) {
  const [state, setState] = useState<"idle" | "asking" | "busy" | "failed">("idle");
  const change = async (work: (sync: typeof import("@/lib/sync")) => Promise<void>) => {
    setState("busy");
    try {
      await work(await import("@/lib/sync"));
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Laptop className="size-6 shrink-0 text-ink-soft" aria-hidden />
        <div className="min-w-0 flex-1 basis-40">
          <p className="font-semibold break-words">{computer.name}</p>
          <p className="text-sm text-ink-soft">
            {computer.synced ? `Last sent ${day(computer.synced)}` : "Nothing sent yet"}
          </p>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px]">
          <input
            type="checkbox"
            className="size-5 accent-neon"
            checked={computer.folders}
            disabled={state === "busy"}
            onChange={(e) => {
              const keep = e.target.checked;
              change((sync) => sync.setFolders(computer.id, keep));
            }}
          />
          Folder names
        </label>
        <Button variant="ghost" size="sm" onClick={() => setState("asking")}>
          Remove<span className="sr-only"> {computer.name}</span>
        </Button>
      </div>
      {state === "failed" && (
        <p role="alert" className="mt-2 text-destructive">
          That didn&apos;t work. Check your connection and try again.
        </p>
      )}
      {state === "asking" && (
        <div className="mt-3 rounded-[4px] bg-destructive/8 p-4" role="alert">
          <p className="font-medium">
            Remove this computer and every day it sent? If its logs are gone, this may be the only
            copy.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              className="text-white [--edge:var(--color-line)] [--fill:#c22a3f] hover:[--fill:#a82236]"
              onClick={() => change((sync) => sync.removeComputer(computer.id))}
            >
              Remove it
            </Button>
            <Button variant="ghost" onClick={() => setState("idle")}>
              Keep it
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

/** The computers that send their totals to this account. */
export function Computers() {
  const { computers } = useTokAi();
  return (
    <section aria-labelledby="computers">
      <h2 id="computers" className="text-2xl font-semibold">
        Your computers
      </h2>
      {computers.length > 0 && (
        <>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {computers.map((c) => (
              <Row key={c.id} computer={c} />
            ))}
          </ul>
          <p className="mt-4 max-w-xl leading-relaxed text-ink-soft">
            Their numbers are added together. Turning folder names off also deletes the ones already
            in your account.
          </p>
        </>
      )}
      <p className="mt-4 max-w-xl leading-relaxed text-ink-soft">
        {computers.length
          ? "To add another one, run this on it:"
          : "To see your stats here and on your phone, run this on the computer you code on:"}
      </p>
      <code className="mt-3 inline-block rounded-[4px] border border-line bg-night px-4 py-3 font-mono">
        npx tokai-cli login
      </code>
    </section>
  );
}
