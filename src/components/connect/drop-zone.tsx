"use client";

import { FileUp } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  hint: ReactNode;
  accept: string;
  onFile: (file: File) => void;
  disabled?: boolean;
  compact?: boolean;
};

export function DropZone({ title, hint, accept, onFile, disabled, compact }: Props) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file && !disabled) onFile(file);
      }}
      className={cn(
        "relative flex flex-col items-center justify-center rounded-[24px] border-2 border-dashed text-center transition-colors",
        compact ? "gap-3 px-5 py-7" : "min-h-80 gap-4 px-6 py-10",
        over ? "border-ultra bg-ultra/6" : "border-ink/15 bg-sheet",
        disabled && "opacity-60",
      )}
    >
      <span
        className={cn(
          "grid place-items-center rounded-full transition-colors",
          compact ? "size-11" : "size-14",
          over ? "bg-ultra text-white" : "bg-wash text-ink",
        )}
        aria-hidden
      >
        <FileUp className={compact ? "size-5" : "size-6"} />
      </span>
      <div>
        <p className={cn("font-semibold", compact ? "text-base" : "text-lg")}>{title}</p>
        <p className="mt-1 text-sm text-ink-soft">{hint}</p>
      </div>
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
      <Button
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        Choose a file
      </Button>
    </div>
  );
}
