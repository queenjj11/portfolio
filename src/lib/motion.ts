"use client";

import { useSyncExternalStore } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export { gsap, ScrollTrigger, useGSAP };

function media(query: string) {
  return {
    subscribe(cb: () => void) {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    get: () => window.matchMedia(query).matches,
  };
}

const reduced = media("(prefers-reduced-motion: reduce)");
const fine = media("(hover: hover) and (pointer: fine)");
const no = () => false;

export const useReducedMotion = () => useSyncExternalStore(reduced.subscribe, reduced.get, no);
export const useFinePointer = () => useSyncExternalStore(fine.subscribe, fine.get, no);

/** Frame-rate independent smoothing. */
export const damp = (from: number, to: number, lambda: number, dt: number) =>
  from + (to - from) * (1 - Math.exp(-lambda * dt));

/** Lets the browser draw a frame between two heavy pieces of set-up work. */
export const breathe = () => new Promise<void>((done) => setTimeout(done, 0));
