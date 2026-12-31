"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/motion";

export interface Scene {
  resize(width: number, height: number, dpr: number): void;
  /** time and dt in seconds. `still` is true when the visitor prefers reduced motion. */
  frame(time: number, dt: number, still: boolean): void;
  dispose(): void;
}

type Props = {
  /** Must be stable. Usually a module-level function that dynamically imports the scene. */
  create: (canvas: HTMLCanvasElement) => Promise<Scene>;
  onReady?: (scene: Scene) => void;
  onFail?: () => void;
  className?: string;
  /** Sharpness cap. Lower it for a canvas that covers a lot of the screen. */
  maxDpr?: number;
  /** How soft it may get on a slow device. A photograph needs at least 1. */
  minDpr?: number;
  /** Wait for the first scroll instead of loading as soon as it is near. */
  defer?: boolean;
};

const MAX_DPR = 1.75;
/** Long enough for the opening to settle. */
const EARLY_MS = 5500;

/** Scenes made ahead of time wait their turn, and all of them wait while someone is playing. */
let queue: Promise<unknown> = Promise.resolve();
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * Hosts one WebGL scene. Loads it before it scrolls into view, or once the page
 * has been quiet for a while so menu jumps land on a finished scene. Runs it
 * on the shared GSAP ticker, pauses it off screen, and lowers the resolution
 * if the device cannot keep up.
 */
export function Stage({ create, onReady, onFail, className = "", maxDpr = MAX_DPR, minDpr = 0.75, defer = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const callbacks = useRef({ onReady, onFail });
  useEffect(() => {
    callbacks.current = { onReady, onFail };
  });

  useEffect(() => {
    const el = canvas.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scene: Scene | null = null;
    let loading = false, gone = false, visible = false;
    let dpr = Math.min(devicePixelRatio, maxDpr);
    let slow = 0;

    const size = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (scene && w && h) scene.resize(w, h, dpr);
    };
    const load = async () => {
      if (loading || gone) return;
      loading = true;
      try {
        const made = await create(el);
        if (gone) return made.dispose();
        scene = made;
        size();
        setReady(true);
        callbacks.current.onReady?.(made);
      } catch (error) {
        console.warn("WebGL scene unavailable, showing the static version.", error);
        if (!gone) callbacks.current.onFail?.();
      }
    };

    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting && !defer) load(); }, { rootMargin: "200%" });
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    near.observe(el);
    seen.observe(el);
    const early = setTimeout(() => {
      queue = queue.then(async () => {
        while (!gone && !loading && document.documentElement.hasAttribute("data-sailing")) await pause(800);
        if (gone || loading) return;
        await load();
        await pause(350);
      });
    }, EARLY_MS);
    if (defer) window.addEventListener("scroll", load, { passive: true, once: true });
    const resizer = new ResizeObserver(size);
    resizer.observe(el);

    const tick = (time: number, deltaMs: number) => {
      if (!scene || !visible || document.hidden) return;
      scene.frame(time, Math.min(deltaMs / 1000, 0.05), still.matches);
      // The GPU is struggling once a third of the frames are slow, or about 25 in a row.
      slow = deltaMs > 26 && deltaMs < 200 ? slow + 2 : Math.max(0, slow - 1);
      if (slow > 50 && dpr > minDpr + 0.05) {
        dpr = Math.max(minDpr, dpr * 0.75);
        slow = 0;
        size();
      }
    };
    gsap.ticker.add(tick);

    return () => {
      gone = true;
      clearTimeout(early);
      window.removeEventListener("scroll", load);
      gsap.ticker.remove(tick);
      near.disconnect();
      seen.disconnect();
      resizer.disconnect();
      scene?.dispose();
    };
  }, [create, maxDpr, minDpr, defer]);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={`block size-full transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"} ${className}`}
    />
  );
}
