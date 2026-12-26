"use client";

import { useEffect } from "react";
import { getAccount, useAccount } from "@/lib/account";
import { clearSyncedUnless } from "@/lib/store";

const AGAIN_AFTER = 10 * 60_000;

/** Keeps the account's stats fresh on every page, for people who are logged in. */
export function SyncOnVisit() {
  const user = useAccount()?.id;
  useEffect(() => {
    // While a page starts up, useAccount says nobody is logged in. Believing it
    // would delete the saved stats on every visit.
    if (getAccount()?.id !== user) return;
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
