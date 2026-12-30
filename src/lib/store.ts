"use client";

import { useSyncExternalStore } from "react";
import { endDemo, getDemo, getDemoPlan, setDemoPlan, type Demo } from "./demo";
import { SAMPLE_PLAN, sampleRecords } from "./sample";
import type { ToolId } from "./tools";
import { mergeDay, withSynced } from "./merge";
import type { Computer, Synced } from "./synced";
import { recordKey, type DayRecord } from "./types";

/**
 * Storage for daily aggregates, in this browser. Nothing here is ever sent to
 * a server. Days synced from an account only come in, as a separate copy.
 *
 * TODO: move to IndexedDB (Dexie) before exports with years of history land.
 */

// Keys keep the project's first name, Tally, so stats saved before the rename still load.
const DAYS_KEY = "tally.v1.days";
const SAMPLE_KEY = "tally.v1.sample";
/** What the person pays per month for their coding-agent plan, in dollars. */
const PLAN_KEY = "tally.v1.plan";
/** The account's stats, while logged in. See sync.ts. */
const SYNCED_KEY = "tokai.v1.synced";
/** Whether the countdown plays its music. See countdown/sound.ts. */
export const SOUND_KEY = "tokai.v1.sound";
const CHANGE_EVENT = "tokai:change";

export type Snapshot = {
  /** What the dashboard shows: the sample while sample mode is on. */
  records: DayRecord[];
  /** The person's own days, from this browser and their account together. */
  own: DayRecord[];
  /** The days saved in this browser only. */
  local: DayRecord[];
  /** The computers that sync to their account, while logged in. */
  computers: Computer[];
  sample: boolean;
  /** A recording with the sample year (demo.ts). `local` stays the person's own. */
  demo: Demo | null;
};

const EMPTY: Snapshot = {
  records: [],
  own: [],
  local: [],
  computers: [],
  sample: false,
  demo: null,
};

type Saved = {
  days: string | null;
  sample: string | null;
  synced: string | null;
  demo: Demo | null;
};
let cache: (Saved & { snap: Snapshot }) | null = null;

function parse(raw: string | null): DayRecord[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? (value as DayRecord[]) : [];
  } catch {
    return [];
  }
}

function parseSynced(raw: string | null): Synced | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Synced> | null;
    return Array.isArray(value?.records) && Array.isArray(value.computers)
      ? (value as Synced)
      : null;
  } catch {
    return null;
  }
}

function getSnapshot(): Snapshot {
  const days = localStorage.getItem(DAYS_KEY);
  const sample = localStorage.getItem(SAMPLE_KEY);
  const synced = localStorage.getItem(SYNCED_KEY);
  const demo = getDemo();
  if (
    cache &&
    cache.days === days &&
    cache.sample === sample &&
    cache.synced === synced &&
    cache.demo === demo
  ) {
    return cache.snap;
  }
  const local = parse(days);
  const account = parseSynced(synced);
  // A clean demo passes for someone's own stats. A labelled one is the sample.
  const own = demo
    ? demo === "clean"
      ? sampleRecords()
      : []
    : withSynced(local, account?.records ?? []);
  const isSample = demo ? demo === "labelled" : sample === "1";
  const snap: Snapshot = {
    own,
    local,
    computers: account?.computers ?? [],
    sample: isSample,
    demo,
    records: isSample ? sampleRecords() : own,
  };
  cache = { days, sample, synced, demo, snap };
  return snap;
}

/** Replaces the account's stats. The same stats again change nothing on screen. */
export function setSynced(synced: Synced) {
  const before = localStorage.getItem(SYNCED_KEY);
  const next = JSON.stringify(synced);
  if (next === before) return;
  // The first real numbers end the sample, like an import does.
  if (!before && synced.records.length) localStorage.removeItem(SAMPLE_KEY);
  localStorage.setItem(SYNCED_KEY, next);
  notify();
}

/** Stats of an account that's no longer logged in here don't belong here. */
export function clearSyncedUnless(user?: string) {
  const raw = localStorage.getItem(SYNCED_KEY);
  if (raw === null || (user && parseSynced(raw)?.user === user)) return;
  localStorage.removeItem(SYNCED_KEY);
  notify();
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  // "#demo" added to the address of an open page.
  window.addEventListener("hashchange", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("hashchange", onChange);
  };
}

const notify = () => window.dispatchEvent(new Event(CHANGE_EVENT));

export function useTokAi(): Snapshot {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

function writeLocal(records: DayRecord[]) {
  localStorage.setItem(DAYS_KEY, JSON.stringify(records));
  notify();
}

/**
 * Adds a tool's days. A day that already exists for that tool is merged by
 * mergeDay, never added to, so re-importing the same history can't double-count.
 */
export function importDays(days: DayRecord[]): { added: number; replaced: number } {
  const byKey = new Map(getSnapshot().local.map((r) => [recordKey(r), r]));
  let added = 0;
  let replaced = 0;
  for (const day of days) {
    const key = recordKey(day);
    const old = byKey.get(key);
    if (old) replaced++;
    else added++;
    byKey.set(key, old ? mergeDay(old, day) : day);
  }
  localStorage.removeItem(SAMPLE_KEY);
  endDemo();
  writeLocal([...byKey.values()]);
  return { added, replaced };
}

export function removeTool(tool: ToolId) {
  writeLocal(getSnapshot().local.filter((r) => r.tool !== tool));
}

/** Deletes what this browser saved. Synced stats belong to the account. */
export function deleteAll() {
  localStorage.removeItem(DAYS_KEY);
  localStorage.removeItem(SAMPLE_KEY);
  localStorage.removeItem(PLAN_KEY);
  localStorage.removeItem(SOUND_KEY);
  notify();
}

export function leaveDemo() {
  endDemo();
  notify();
}

export function setSample(on: boolean) {
  if (on) localStorage.setItem(SAMPLE_KEY, "1");
  else localStorage.removeItem(SAMPLE_KEY);
  notify();
}

export { SAMPLE_PLAN } from "./sample";

function getPlan(): number | null {
  const demo = getDemo();
  const raw = demo ? getDemoPlan() : localStorage.getItem(PLAN_KEY);
  if (raw === null) return demo === "clean" ? SAMPLE_PLAN : null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Monthly plan price in dollars; 0 means pay-as-you-go; null means not chosen yet. */
export function usePlan(): number | null {
  return useSyncExternalStore(subscribe, getPlan, () => null);
}

export function setPlan(monthly: number | null) {
  const plan = monthly === null || monthly < 0 ? null : String(Math.round(monthly * 100) / 100);
  if (getDemo()) setDemoPlan(plan);
  else if (plan === null) localStorage.removeItem(PLAN_KEY);
  else localStorage.setItem(PLAN_KEY, plan);
  notify();
}
