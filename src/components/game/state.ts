"use client";

import { useSyncExternalStore } from "react";

let sailing = false;
const listeners = new Set<() => void>();

/** True while someone is playing. The page then stays put and the navigation steps aside. */
export function setSailing(next: boolean) {
  if (next === sailing) return;
  sailing = next;
  document.documentElement.style.overflow = next ? "hidden" : "";
  document.documentElement.toggleAttribute("data-sailing", next);
  listeners.forEach((l) => l());
}

export const useSailing = () =>
  useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => sailing, () => false);
