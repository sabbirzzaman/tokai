"use client";

import { X } from "lucide-react";
import { leaveDemo } from "@/lib/store";

/** The small mark on a recording with sample data. `#demo-clean` hides it. */
export function DemoLabel() {
  return (
    <div className="fixed bottom-4 left-4 z-40 flex items-center rounded-[4px] bg-sun pl-3 text-sm font-medium text-night">
      Sample data
      <button
        type="button"
        onClick={leaveDemo}
        className="grid size-11 place-items-center rounded-[4px] hover:bg-night/10"
      >
        <X className="size-4" aria-hidden />
        <span className="sr-only">Leave the demo</span>
      </button>
    </div>
  );
}
