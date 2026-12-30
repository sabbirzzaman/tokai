"use client";

import { useSyncExternalStore } from "react";
import { endDemo, getDemo, getDemoPlan, setDemoPlan, type Demo } from "./demo";
import { SAMPLE_PLAN, sampleRecords } from "./sample";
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
/** Whether the countdown plays its music. See countdown/sound.ts. */
export const SOUND_KEY = "tokai.v1.sound";
const CHANGE_EVENT = "tokai:change";

export type Snapshot = {
  /** What the dashboard shows: the sample while sample mode is on. */
  records: DayRecord[];
  /** The person's own imported days, kept while they browse the sample. */
  own: DayRecord[];
  sample: boolean;
  /** A recording with the sample year (demo.ts). What's saved stays as it is. */
  demo: Demo | null;
};

const EMPTY: Snapshot = { records: [], own: [], sample: false, demo: null };

type Saved = { raw: string | null; sample: string | null; demo: Demo | null };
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

/** The person's own days, also while a demo or the sample is on screen. */
const savedDays = () => parse(localStorage.getItem(DAYS_KEY));

function getSnapshot(): Snapshot {
  const raw = localStorage.getItem(DAYS_KEY);
  const sample = localStorage.getItem(SAMPLE_KEY);
  const demo = getDemo();
  if (cache && cache.raw === raw && cache.sample === sample && cache.demo === demo) {
    return cache.snap;
  }
  // A clean demo passes for someone's own stats. A labelled one is the sample.
  const own = demo ? (demo === "clean" ? sampleRecords() : []) : parse(raw);
  const isSample = demo ? demo === "labelled" : sample === "1";
  const snap: Snapshot = {
    own,
    sample: isSample,
    demo,
    records: isSample ? sampleRecords() : own,
  };
  cache = { raw, sample, demo, snap };
  return snap;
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

function writeOwn(records: DayRecord[]) {
  localStorage.setItem(DAYS_KEY, JSON.stringify(records));
  notify();
}

/**
 * Adds a tool's days. A day that already exists for that tool is merged by
 * mergeDay, never added to, so re-importing the same history can't double-count.
 */
export function importDays(days: DayRecord[]): { added: number; replaced: number } {
  const byKey = new Map(savedDays().map((r) => [recordKey(r), r]));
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
  writeOwn([...byKey.values()]);
  return { added, replaced };
}

export function removeTool(tool: ToolId) {
  writeOwn(savedDays().filter((r) => r.tool !== tool));
}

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
