"use client";

import { useEffect, useRef, useState } from "react";
import { links, person } from "@/content/site";
import { MagneticLink } from "@/components/ui/Magnetic";
import { gsap } from "@/lib/motion";
import { toggleLights, useLights } from "@/lib/room";

const mailto = `mailto:${links.email}?subject=${encodeURIComponent(`Hello ${person.firstName}`)}`;

export function Contact() {
  const lights = useLights();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(links.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = mailto;
    }
  };

  return (
    <section id="contact" data-mood="shore" data-bar="room" aria-labelledby="contact-title" className="relative flex min-h-svh flex-col overflow-clip pt-[16vh]">
      <Cord />
      <div className="gutter flex-1">
        <h2 id="contact-title" className="display title max-w-[8ch]">{lights ? "There you are." : "Pull the cord."}</h2>
        <p className="mt-8 max-w-[25ch] md:max-w-[36ch] text-[clamp(1.2rem,1.9vw,1.8rem)] leading-snug">
          A role, a project, a question about how the liquid works: write to me.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <MagneticLink href={mailto} className="btn-solid text-[1.15em]" strength={0.4}>Write to {person.firstName}</MagneticLink>
          <button type="button" onClick={copy} className="btn text-[1.15em]">{copied ? "Address copied" : "Copy the address"}</button>
        </div>
        <span role="status" className="sr-only">{copied ? "Email address copied" : ""}</span>
      </div>
      <a
        href={mailto}
        className="gutter mt-[9vh] block font-display text-[clamp(1.2rem,7.7vw,11rem)] leading-tight font-extrabold tracking-[-0.04em] whitespace-nowrap transition-[font-stretch] duration-500 [font-stretch:92%] hover:text-lamp hover:[font-stretch:97%]"
      >
        {links.email}
      </a>
      <footer className="gutter mt-[6vh] flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-6 text-base">
        <p>{person.name}, 2026. Printed in the dark.</p>
        <ul className="flex flex-wrap gap-6">
          {links.githubUsername && <li><a className="link" href={`https://github.com/${links.githubUsername}`}>GitHub</a></li>}
          {links.linkedin && <li><a className="link" href={links.linkedin}>LinkedIn</a></li>}
          <li><a className="link" href="#river">Back to the river</a></li>
        </ul>
      </footer>
    </section>
  );
}

const POINTS = 16;

/** A light cord simulated as a chain of points. Pull it far enough and it clicks. */
function Cord() {
  const box = useRef<HTMLDivElement>(null);
  const path = useRef<SVGPathElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const lights = useLights();

  useEffect(() => {
    const el = box.current!, knob = handle.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cx = 160;
    let length = 0, seg = 0, visible = false, armed = false, dragged = false;
    let hold: { x: number; y: number } | null = null;
    let pts: { x: number; y: number; px: number; py: number }[] = [];

    const reset = () => {
      length = el.clientHeight * 0.6;
      seg = length / (POINTS - 1);
      pts = Array.from({ length: POINTS }, (_, i) => ({ x: cx, y: i * seg, px: cx + (still ? 0 : i * 0.25), py: i * seg }));
      draw();
    };
    const draw = () => {
      let d = `M${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < POINTS - 1; i++)
        d += `Q${pts[i].x} ${pts[i].y} ${(pts[i].x + pts[i + 1].x) / 2} ${(pts[i].y + pts[i + 1].y) / 2}`;
      const end = pts[POINTS - 1], prev = pts[POINTS - 3];
      path.current!.setAttribute("d", `${d}L${end.x} ${end.y}`);
      const a = Math.atan2(end.x - prev.x, end.y - prev.y);
      knob.style.transform = `translate(${end.x}px, ${end.y}px) translateX(-50%) rotate(${-a}rad)`;
    };
    const tick = () => {
      if (!visible || still) return;
      for (let step = 0; step < 2; step++) {
        for (let i = 1; i < POINTS; i++) {
          const p = pts[i];
          const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985;
          p.px = p.x;
          p.py = p.y;
          p.x += vx;
          p.y += vy + 0.22;
        }
        for (let k = 0; k < 14; k++) {
          if (hold) Object.assign(pts[POINTS - 1], hold);
          for (let i = 0; i < POINTS - 1; i++) {
            const a = pts[i], b = pts[i + 1];
            const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 1;
            const push = ((dist - seg) / dist) * 0.5;
            if (i > 0) { a.x += dx * push; a.y += dy * push; } else { b.x -= dx * push; b.y -= dy * push; }
            b.x -= dx * push;
            b.y -= dy * push;
          }
        }
      }
      draw();
    };

    const down = (e: PointerEvent) => {
      knob.setPointerCapture(e.pointerId);
      const r = el.getBoundingClientRect();
      hold = { x: e.clientX - r.left, y: e.clientY - r.top };
      armed = true;
      dragged = false;
    };
    const move = (e: PointerEvent) => {
      if (!hold) return;
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left - cx, y = Math.max(20, e.clientY - r.top);
      // The cord barely stretches, so the knob stays within reach.
      const far = Math.hypot(x, y), k = Math.min(1, (length * 1.16) / far);
      hold = { x: cx + x * k, y: y * k };
      dragged ||= Math.abs(x) > 6;
      if (armed && far > length * 1.09) {
        armed = false;
        dragged = true;
        toggleLights();
      }
    };
    const up = () => { hold = null; };
    // Keyboard, tap and click all work. A drag that already clicked does not click twice.
    const click = () => {
      if (dragged) { dragged = false; return; }
      if (!still) pts[POINTS - 1].py -= 26;
      toggleLights();
    };

    reset();
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(el);
    const ro = new ResizeObserver(reset);
    ro.observe(el);
    knob.addEventListener("pointerdown", down);
    knob.addEventListener("pointermove", move);
    knob.addEventListener("pointerup", up);
    knob.addEventListener("pointercancel", up);
    knob.addEventListener("click", click);
    gsap.ticker.add(tick);
    return () => {
      io.disconnect();
      ro.disconnect();
      knob.removeEventListener("pointerdown", down);
      knob.removeEventListener("pointermove", move);
      knob.removeEventListener("pointerup", up);
      knob.removeEventListener("pointercancel", up);
      knob.removeEventListener("click", click);
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <div ref={box} className="pointer-events-none absolute top-0 right-[-7.4rem] z-10 h-[62svh] w-80 md:right-[8vw]">
      <svg aria-hidden className="absolute inset-0 size-full overflow-visible">
        <path ref={path} fill="none" stroke="var(--paper)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <button
        ref={handle}
        type="button"
        aria-label={lights ? "Pull the cord to turn the lights off" : "Pull the cord to turn the lights on"}
        data-cursor="Pull"
        className="pointer-events-auto absolute top-0 left-0 h-20 w-12 origin-top cursor-grab touch-none active:cursor-grabbing"
      >
        <span className="mx-auto block h-16 w-6 rounded-b-full bg-lamp shadow-[0_0_40px_4px_color-mix(in_srgb,var(--lamp)_60%,transparent)]" />
      </button>
    </div>
  );
}
