"use client";

import { useEffect } from "react";
import { useAccount } from "@/lib/account";
import { clearSyncedUnless } from "@/lib/store";

const AGAIN_AFTER = 10 * 60_000;

/** Keeps the account's stats fresh on every page, for people who are logged in. */
export function SyncOnVisit() {
  const user = useAccount()?.id;
  useEffect(() => {
    clearSyncedUnless(user);
    if (!user) return;
    let last = 0;
    const refresh = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < AGAIN_AFTER) return;
      last = Date.now();
      // Offline is fine: the last stats are still here.
      import("@/lib/sync").then((m) => m.refresh()).catch(() => {});
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [user]);
  return null;
}
