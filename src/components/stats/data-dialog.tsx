"use client";

import { useState } from "react";
import { ToolAvatar } from "@/components/tool-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatShort } from "@/lib/dates";
import { formatInt } from "@/lib/format";
import { deleteAll, leaveDemo, removeTool, type Snapshot } from "@/lib/store";
import { TOOLS, type ToolId } from "@/lib/tools";

export function sourcesOf(records: Snapshot["own"]) {
  const map = new Map<ToolId, { days: number; first: string; last: string; prompts: number }>();
  for (const r of records) {
    const cur = map.get(r.tool);
    if (!cur) map.set(r.tool, { days: 1, first: r.d, last: r.d, prompts: r.prompts });
    else {
      cur.days++;
      cur.prompts += r.prompts;
      if (r.d < cur.first) cur.first = r.d;
      if (r.d > cur.last) cur.last = r.d;
    }
  }
  return [...map.entries()].map(([tool, v]) => ({ tool, ...v }));
}

export function DataDialog({
  snap,
  open,
  onOpenChange,
}: {
  snap: Snapshot;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const sources = sourcesOf(snap.own);
  const bytes = new Blob([JSON.stringify(snap.own)]).size;

  // Nothing in a demo is the person's own, so there's nothing here to delete.
  if (snap.demo) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="gap-0 rounded-[8px] bg-sheet p-6 sm:max-w-lg sm:p-8">
          <DialogTitle className="text-3xl leading-tight font-bold squeeze">
            This is the demo
          </DialogTitle>
          <DialogDescription className="mt-2 text-[15px] leading-relaxed text-ink-soft">
            These numbers are made up. Your own saved stats haven&apos;t been touched, and come back
            when you leave the demo or close this tab.
          </DialogDescription>
          <Button className="mt-6 self-start" onClick={leaveDemo}>
            Leave the demo
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setConfirm(false);
      }}
    >
      <DialogContent className="gap-0 rounded-[8px] bg-sheet p-6 sm:max-w-lg sm:p-8">
        <DialogTitle className="text-3xl leading-tight font-bold squeeze">Your data</DialogTitle>
        <DialogDescription className="mt-2 text-[15px] leading-relaxed text-ink-soft">
          TokAi keeps one row of totals per AI per day, plus the plan price and sound setting you
          picked, in this browser only. No messages, code or files.
          {bytes > 2 ? ` That's ${formatInt(Math.ceil(bytes / 1024))} KB right now.` : ""}
        </DialogDescription>

        {sources.length ? (
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {sources.map((s) => (
              <li key={s.tool} className="flex items-center gap-3 py-3">
                <ToolAvatar tool={s.tool} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{TOOLS[s.tool].name}</p>
                  <p className="text-sm text-ink-soft">
                    {formatInt(s.days)} days, {formatShort(s.first)} to {formatShort(s.last)}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => removeTool(s.tool)}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 rounded-[4px] bg-paper p-4 text-sm text-ink-soft">
            {snap.sample
              ? "You haven't connected anything yet. The sample isn't stored; it's generated on the fly."
              : "Nothing stored yet."}
          </p>
        )}

        <div className="mt-6">
          {confirm ? (
            <div className="rounded-[4px] bg-destructive/8 p-4" role="alert">
              <p className="font-medium">
                Delete every day from every AI? This can&apos;t be undone.
              </p>
              <div className="mt-3 flex gap-2">
                <Button
                  className="bg-destructive text-white hover:bg-destructive/90"
                  onClick={() => {
                    deleteAll();
                    setConfirm(false);
                    onOpenChange(false);
                  }}
                >
                  Delete everything
                </Button>
                <Button variant="ghost" onClick={() => setConfirm(false)}>
                  Keep my data
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="destructive"
              onClick={() => setConfirm(true)}
              disabled={!sources.length && !snap.sample}
            >
              Delete all my data
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
