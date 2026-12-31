"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger, damp } from "@/lib/motion";
import { room } from "@/lib/room";

/**
 * Runs the room: smooth scrolling, the light that follows the pointer, and
 * the latent ink it reveals. One ticker drives all of it.
 */
export function Room() {
  const light = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.11 });
    lenis.on("scroll", ScrollTrigger.update);

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const latent = new Set<HTMLElement>();
    const seen = new IntersectionObserver((entries) =>
      entries.forEach((e) => {
        const el = e.target as HTMLElement;
        if (e.isIntersecting) latent.add(el);
        else latent.delete(el);
      }),
    );
    document.querySelectorAll<HTMLElement>("[data-latent]").forEach((el) => seen.observe(el));

    room.x = innerWidth * 0.5;
    room.y = innerHeight * 0.4;
    let x = room.x, y = room.y, size = 1, targetSize = 1, awake = 0;

    const move = (e: PointerEvent) => {
      room.x = e.clientX;
      room.y = e.clientY;
      const target = e.target as Element | null;
      // The portrait has a torch of its own.
      awake = target?.closest?.("[data-torch]") ? 0 : 1;
      const tip = target?.closest?.<HTMLElement>("[data-cursor]")?.dataset.cursor ?? "";
      if (label.current && label.current.textContent !== tip) label.current.textContent = tip;
      targetSize = tip ? 2.1 : target?.closest?.("a, button") ? 1.6 : 1;
    };
    const leave = () => { awake = 0; };
    // An embedded video keeps the pointer to itself, so the light steps aside.
    const over = (e: PointerEvent) => { if (e.target instanceof HTMLIFrameElement) leave(); };
    window.addEventListener("pointerover", over, { passive: true });
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);

    const tick = (time: number, deltaMs: number) => {
      lenis.raf(time * 1000);
      const dt = Math.min(deltaMs / 1000, 0.05);
      x = damp(x, room.x, 16, dt);
      y = damp(y, room.y, 16, dt);
      size = damp(size, targetSize, 10, dt);
      if (light.current) {
        light.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        light.current.style.opacity = String(fine.matches ? awake : 0);
        light.current.style.setProperty("--ring", String(size));
      }
      latent.forEach((el) => {
        const r = el.getBoundingClientRect();
        // Without a mouse, the light sweeps across as the note scrolls by.
        const p = 1 - (r.top + r.height) / (innerHeight + r.height);
        const lx = fine.matches ? x - r.left : r.width * (p * 2 - 0.5);
        const ly = fine.matches ? y - r.top : r.height / 2;
        el.style.setProperty("--lx", `${lx}px`);
        el.style.setProperty("--ly", `${ly}px`);
      });
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    document.fonts.ready.then(() => ScrollTrigger.refresh());

    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", over);
      document.documentElement.removeEventListener("pointerleave", leave);
      seen.disconnect();
      lenis.destroy();
    };
  }, []);

  return (
    <div ref={light} aria-hidden className="lamp pointer-events-none fixed top-0 left-0 z-50 opacity-0 transition-opacity duration-300">
      <div className="absolute size-[26rem] -translate-1/2 rounded-full bg-[radial-gradient(circle,rgb(255_244_232/0.2),transparent_65%)] mix-blend-screen" />
      <div
        className="absolute size-9 -translate-1/2 rounded-full border-[1.5px] border-beam mix-blend-difference"
        style={{ scale: "var(--ring, 1)" }}
      />
      <span ref={label} className="absolute top-10 left-6 bg-beam px-2 text-sm font-semibold whitespace-nowrap text-on-beam empty:hidden" />
    </div>
  );
}
