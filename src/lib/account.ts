"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { SUPABASE_KEY, SUPABASE_URL } from "./account-config";
import { clearSyncedUnless } from "./store";
import { accountFrom, withoutGitHubToken, type Account } from "./account-session";

/**
 * Optional accounts, with GitHub login. The login library is only loaded when
 * someone logs in or already is, so it costs everyone else nothing.
 */

const SESSION_KEY = "tokai.v1.session";
const CHANGE_EVENT = "tokai:account";
const notify = () => window.dispatchEvent(new Event(CHANGE_EVENT));

const storage = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, withoutGitHubToken(value)),
  removeItem: (key: string) => localStorage.removeItem(key),
};

let loading: Promise<SupabaseClient> | null = null;

/** The login library, loaded the first time it's needed. */
export function client(): Promise<SupabaseClient> {
  loading ??= import("@supabase/supabase-js").then(({ createClient }) => {
    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        flowType: "pkce",
        storageKey: SESSION_KEY,
        storage,
        // Only /auth/callback reads a login from the address, and does it itself.
        detectSessionInUrl: false,
      },
    });
    supabase.auth.onAuthStateChange(notify);
    return supabase;
  });
  // A failed download shouldn't stick until the page is reloaded.
  loading.catch(() => (loading = null));
  return loading;
}

let cache: { saved: string | null; account: Account | null } | null = null;

/** Who is logged in on this browser right now. Components use useAccount. */
export function getAccount(): Account | null {
  const saved = localStorage.getItem(SESSION_KEY);
  if (cache?.saved !== saved) cache = { saved, account: accountFrom(saved) };
  return cache.account;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** The person logged in on this browser, or null. */
export function useAccount(): Account | null {
  return useSyncExternalStore(subscribe, getAccount, () => null);
}

/** Leaves for GitHub, which sends people back to /auth/callback. */
export async function logIn() {
  const { auth } = await client();
  const { error } = await auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  });
  if (error) throw error;
}

export type LogInResult = "done" | "cancelled" | "failed";

async function readCallback(): Promise<LogInResult> {
  const query = new URLSearchParams(window.location.search);
  // The code works once, but it still doesn't belong in the history.
  window.history.replaceState(null, "", window.location.pathname);
  if (query.get("error") === "access_denied") return "cancelled";
  const code = query.get("code");
  if (!code) return "failed";
  const { auth } = await client();
  const { error } = await auth.exchangeCodeForSession(code);
  return error ? "failed" : "done";
}

// React runs effects twice in development, but the code can only be read once.
let callback: Promise<LogInResult> | null = null;

/** Finishes a login on /auth/callback. */
export function finishLogIn(): Promise<LogInResult> {
  if (!callback || window.location.search) {
    callback = readCallback().catch((): LogInResult => "failed");
  }
  return callback;
}

/**
 * Asks the server whether this login still works. If the account was deleted
 * on another device, this logs out here too.
 */
export async function checkAccount() {
  const { auth } = await client();
  const { error } = await auth.getUser();
  if (error?.status === 403) await logOut();
}

/** Logs out on this browser only. */
export async function logOut() {
  const { auth } = await client();
  await auth.signOut({ scope: "local" });
  // The library can leave half-finished login attempts behind.
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(SESSION_KEY)) localStorage.removeItem(key);
  }
  clearSyncedUnless();
  notify();
}

/** Deletes the account and everything stored with it, on the server. */
export async function deleteAccount() {
  const supabase = await client();
  const { error } = await supabase.rpc("delete_account");
  if (error) throw error;
  await logOut();
}
