"use client";

import { useEffect, useSyncExternalStore } from "react";
import { SOUND_KEY } from "../store";
import type { Show } from "./show";
import { LEAD, soundtrack } from "./soundtrack";

/**
 * Plays the countdown's music. Browsers only allow sound that starts in a
 * click, so Play buttons call `allowSound` right in their handler. One audio
 * context is kept, so a click on another page of the site counts too.
 */

let ctx: AudioContext | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function subscribe(change: () => void) {
  listeners.add(change);
  window.addEventListener("storage", change);
  return () => {
    listeners.delete(change);
    window.removeEventListener("storage", change);
  };
}

/** Off until turned on for people who asked their device for less motion. */
function wanted(): boolean {
  const saved = localStorage.getItem(SOUND_KEY);
  if (saved !== null) return saved === "on";
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const audible = () => wanted() && ctx?.state === "running";

/** Call it inside a click. Does nothing when the person has the sound off. */
export function allowSound() {
  if (!wanted() || typeof AudioContext === "undefined") return;
  if (!ctx) {
    ctx = new AudioContext();
    ctx.addEventListener("statechange", notify);
    // iOS stops the sound when you leave the page or get a call.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) void ctx?.resume().catch(() => undefined);
    });
  }
  if (ctx.state !== "running") {
    void ctx.resume().catch(() => undefined);
    // Older iPhones only wake up once something plays.
    const silence = ctx.createBufferSource();
    silence.buffer = ctx.createBuffer(1, 1, 22_050);
    silence.connect(ctx.destination);
    silence.start();
  }
}

export function setSound(on: boolean) {
  localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  if (on) allowSound();
  notify();
}

/** Joins the music where the countdown is now. Returns how to stop it. */
function playFrom(ctx: AudioContext, music: AudioBuffer, startAt: number): () => void {
  const source = ctx.createBufferSource();
  source.buffer = music;
  const fade = ctx.createGain();
  source.connect(fade).connect(ctx.destination);
  // Wireless headphones are late, so they get the music a little earlier.
  const late = ctx.outputLatency || ctx.baseLatency || 0;
  const now = ctx.currentTime;
  const offset = (Date.now() - startAt) / 1000 + LEAD + late;
  if (offset < 0) source.start(now - offset);
  else if (offset < music.duration) {
    fade.gain.setValueAtTime(0, now);
    fade.gain.linearRampToValueAtTime(1, now + 0.08);
    source.start(now, offset);
  } else return () => undefined;
  return () => {
    const end = ctx.currentTime;
    fade.gain.cancelScheduledValues(end);
    fade.gain.setTargetAtTime(0, end, 0.03);
    source.stop(end + 0.2);
  };
}

/** Plays along with a countdown that starts at `startAt`. True while it can be heard. */
export function useSoundtrack(show: Show | null, startAt: number | null): boolean {
  const on = useSyncExternalStore(subscribe, audible);

  // Ready before Play is pressed.
  useEffect(() => {
    if (show && wanted()) soundtrack(show).catch(() => undefined);
  }, [show]);

  useEffect(() => {
    if (!show || startAt === null || !on) return;
    let live = true;
    let stop: (() => void) | null = null;
    soundtrack(show).then(
      (music) => {
        if (live && ctx) stop = playFrom(ctx, music, startAt);
      },
      () => undefined,
    );
    return () => {
      live = false;
      stop?.();
    };
  }, [show, startAt, on]);

  return on;
}
