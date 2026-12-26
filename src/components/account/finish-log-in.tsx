"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { finishLogIn, type LogInResult } from "@/lib/account";
import { linkRequestWaiting } from "@/lib/link-request";
import { LogInButton } from "./log-in-button";

export function FinishLogIn() {
  const router = useRouter();
  const [result, setResult] = useState<LogInResult | null>(null);

  useEffect(() => {
    let live = true;
    finishLogIn().then((r) => {
      if (!live) return;
      if (r === "done") router.replace(linkRequestWaiting() ? "/link" : "/account");
      else setResult(r);
    });
    return () => {
      live = false;
    };
  }, [router]);

  if (!result) {
    return (
      <div className="flex min-h-80 flex-col items-center justify-center gap-4 text-center">
        <LoaderCircle className="size-8 animate-spin text-neon" aria-hidden />
        <p className="text-lg font-semibold">Logging you in</p>
      </div>
    );
  }
  return (
    <div role="alert">
      <h1 className="text-5xl leading-[0.95] font-bold squeeze">
        {result === "cancelled" ? "You're not logged in." : "That login didn't work."}
      </h1>
      <p className="mt-4 mb-8 max-w-2xl text-lg leading-relaxed text-ink-soft">
        {result === "cancelled"
          ? "You stopped on GitHub, so nothing was saved. You can use TokAi without an account."
          : "The link from GitHub was too old, or it was opened in a different browser. Start again from here."}
      </p>
      <LogInButton>Try again</LogInButton>
    </div>
  );
}
