"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { logIn } from "@/lib/account";

export function LogInButton({ children = "Continue with GitHub" }: { children?: string }) {
  const [state, setState] = useState<"idle" | "leaving" | "failed">("idle");
  return (
    <div>
      <Button
        size="lg"
        disabled={state === "leaving"}
        onClick={() => {
          setState("leaving");
          logIn().catch(() => setState("failed"));
        }}
      >
        {state === "leaving" ? "Opening GitHub…" : children}
      </Button>
      {state === "failed" && (
        <p role="alert" className="mt-4 text-destructive">
          Couldn&apos;t reach the login. Check your connection and try again.
        </p>
      )}
    </div>
  );
}
