"use client";

import { useSyncExternalStore } from "react";
import { gsap } from "gsap";

/**
 * Shared state of the darkroom. The numeric fields are read inside render
 * loops, so they live outside React and never cause a re-render.
 */
export const room = {
  /** Pointer in CSS pixels. */
  x: 0,
  y: 0,
  /** 0 = safelight, 1 = room lights on. Tweened. */
  light: 0,
  /** 0 = blank sheet, 1 = hero picture developed. Tweened by the intro. */
  develop: 0,
};

let on = false;
const listeners = new Set<() => void>();

export function setLights(next: boolean) {
  if (next === on) return;
  on = next;
  document.documentElement.dataset.lights = on ? "on" : "off";
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  gsap.killTweensOf(room, "light");
  // Tubes flicker when they strike; they simply go out.
  if (still) room.light = on ? 1 : 0;
  else if (on)
    gsap
      .timeline()
      .to(room, { light: 0.7, duration: 0.05 })
      .to(room, { light: 0.1, duration: 0.09 })
      .to(room, { light: 1, duration: 0.3 });
  else gsap.to(room, { light: 0, duration: 0.35 });
  listeners.forEach((l) => l());
}

export const toggleLights = () => setLights(!on);

export const useLights = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => on,
    () => false,
  );
