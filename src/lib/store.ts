"use client";

import { useSyncExternalStore } from "react";
import { sampleRecords } from "./sample";
import type { ToolId } from "./tools";
import { mergeDay } from "./merge";
import { recordKey, type DayRecord } from "./types";

/**
 * Local-only storage for daily aggregates. v1 keeps everything in this
 * browser; nothing here is ever sent to a server.
 *
 * TODO: move to IndexedDB (Dexie) before exports with years of history land.
 */

// Keys keep the project's first name, Tally, so stats saved before the rename still load.
const DAYS_KEY = "tally.v1.days";
const SAMPLE_KEY = "tally.v1.sample";
/** What the person pays per month for their coding-agent plan, in dollars. */
const PLAN_KEY = "tally.v1.plan";
const CHANGE_EVENT = "tokai:change";

export type Snapshot = {
  /** What the dashboard shows: the sample while sample mode is on. */
  records: DayRecord[];
  /** The person's own imported days, kept while they browse the sample. */
  own: DayRecord[];
  sample: boolean;
};

const EMPTY: Snapshot = { records: [], own: [], sample: false };

let cache: { raw: string | null; sample: string | null; snap: Snapshot } | null = null;

function parse(raw: string | null): DayRecord[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? (value as DayRecord[]) : [];
  } catch {
    return [];
  }
}

function getSnapshot(): Snapshot {
  const raw = localStorage.getItem(DAYS_KEY);
  const sample = localStorage.getItem(SAMPLE_KEY);
  if (cache && cache.raw === raw && cache.sample === sample) return cache.snap;
  const own = parse(raw);
  const isSample = sample === "1";
  const snap: Snapshot = { own, sample: isSample, records: isSample ? sampleRecords() : own };
  cache = { raw, sample, snap };
  return snap;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

const notify = () => window.dispatchEvent(new Event(CHANGE_EVENT));

export function useTokAi(): Snapshot {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

function writeOwn(records: DayRecord[]) {
  localStorage.setItem(DAYS_KEY, JSON.stringify(records));
  notify();
}

/**
 * Adds a tool's days. A day that already exists for that tool is merged by
 * mergeDay, never added to, so re-importing the same history can't double-count.
 */
export function importDays(days: DayRecord[]): { added: number; replaced: number } {
  const own = getSnapshot().own;
  const byKey = new Map(own.map((r) => [recordKey(r), r]));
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
  writeOwn([...byKey.values()]);
  return { added, replaced };
}

export function removeTool(tool: ToolId) {
  writeOwn(getSnapshot().own.filter((r) => r.tool !== tool));
}

export function deleteAll() {
  localStorage.removeItem(DAYS_KEY);
  localStorage.removeItem(SAMPLE_KEY);
  localStorage.removeItem(PLAN_KEY);
  notify();
}

export function setSample(on: boolean) {
  if (on) localStorage.setItem(SAMPLE_KEY, "1");
  else localStorage.removeItem(SAMPLE_KEY);
  notify();
}

export { SAMPLE_PLAN } from "./sample";

function getPlan(): number | null {
  const raw = localStorage.getItem(PLAN_KEY);
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Monthly plan price in dollars; 0 means pay-as-you-go; null means not chosen yet. */
export function usePlan(): number | null {
  return useSyncExternalStore(subscribe, getPlan, () => null);
}

export function setPlan(monthly: number | null) {
  if (monthly === null || monthly < 0) localStorage.removeItem(PLAN_KEY);
  else localStorage.setItem(PLAN_KEY, String(Math.round(monthly * 100) / 100));
  notify();
}
