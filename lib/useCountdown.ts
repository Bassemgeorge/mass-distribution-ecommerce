"use client";

import { useSyncExternalStore } from "react";

// One shared 1-second ticker for every countdown on the page.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let nowSec = 0;

const currentSec = () => Math.floor(Date.now() / 1000);

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    nowSec = currentSec();
    timer = setInterval(() => {
      nowSec = currentSec();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

function getSnapshot() {
  if (!timer) nowSec = currentSec();
  return nowSec;
}

// The server (and the hydrating client) render placeholders, so markup always matches.
const getServerSnapshot = () => null;
const noSubscribe = () => () => {};

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/**
 * Time left until `endsAt` (ms since epoch), ticking every second.
 * `parts` is null before the clock has started on the client (render "--" placeholders).
 */
export function useCountdown(endsAt: number | null): { parts: CountdownParts | null; done: boolean } {
  // No ticking at all while no campaign is live
  const now = useSyncExternalStore(endsAt == null ? noSubscribe : subscribe, getSnapshot, getServerSnapshot);
  if (endsAt == null) return { parts: null, done: true };
  if (now == null) return { parts: null, done: false };
  const left = Math.max(0, Math.floor(endsAt / 1000) - now);
  return {
    parts: {
      days: Math.floor(left / 86400),
      hours: Math.floor((left % 86400) / 3600),
      minutes: Math.floor((left % 3600) / 60),
      seconds: left % 60,
    },
    done: left <= 0,
  };
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

/** "05:12:44" (hours:minutes:seconds), or "--:--:--" before the clock starts. */
export const clockTime = (p: CountdownParts | null) =>
  p ? `${pad2(p.hours)}:${pad2(p.minutes)}:${pad2(p.seconds)}` : "--:--:--";
