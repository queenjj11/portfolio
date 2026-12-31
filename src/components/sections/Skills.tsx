"use client";

import { useRef, useState } from "react";
import { skillGroups } from "@/content/site";
import { lens } from "@/components/lens/state";
import { Copy } from "@/components/ui/Copy";
import { Stage } from "@/components/ui/Stage";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/motion";

const create = async (canvas: HTMLCanvasElement) => (await import("@/components/lens/scene")).createLens(canvas, skillGroups);

/** An eight-bladed iris, `open` from 0 to 1. */
function iris(open: number, w: number, h: number) {
  const reach = Math.hypot(w, h) * 0.56 * open;
  const turn = (1 - open) * 1.6;
  const points = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + turn + Math.PI / 8;
    return `${w / 2 + Math.cos(a) * reach}px ${h / 2 + Math.sin(a) * reach}px`;
  });
  return `polygon(${points.join(",")})`;
}

export function Skills() {
  const root = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const choose = (i: number) => {
    lens.active = i;
    setActive(i);
  };

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const el = view.current!;
        el.style.clipPath = iris(0, innerWidth, innerHeight);
        ScrollTrigger.create({
          trigger: root.current,
          start: "top top",
          end: () => `+=${innerHeight * 0.85}`,
          onUpdate: ({ progress }) => {
            el.style.clipPath = progress >= 1 ? "none" : iris(gsap.parseEase("power1.in")(progress), innerWidth, innerHeight);
          },
          onLeave: () => { el.style.clipPath = "none"; },
        });
        return () => { el.style.clipPath = "none"; };
      });
      // The barrel comes apart, then each element is picked out in turn.
      ScrollTrigger.create({
        trigger: root.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: ({ progress }) => {
          lens.open = gsap.utils.clamp(0, 1, (progress - 0.2) / 0.25);
          const i = gsap.utils.clamp(0, skillGroups.length - 1, Math.floor(((progress - 0.35) / 0.65) * skillGroups.length));
          if (i !== lens.active) choose(i);
        },
      });
    },
    { scope: root },
  );

  const drag = useRef<{ x: number; y: number } | null>(null);

  return (
    <section ref={root} id="skills" aria-labelledby="skills-title" className="relative z-20 -mt-[190svh] h-[430svh] motion-reduce:mt-0">
      <div ref={view} data-bar="room" className="sticky top-0 h-svh overflow-hidden bg-room">
        <div
          className="absolute inset-x-0 top-[13svh] h-[56svh] touch-pan-y md:inset-y-0 md:right-0 md:left-[24%] md:h-full"
          data-cursor="Drag to turn"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            lens.spin += (e.clientX - drag.current.x) * 0.012;
            lens.tilt = gsap.utils.clamp(-0.7, 0.7, lens.tilt + (e.clientY - drag.current.y) * 0.004);
            drag.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
        >
          <Stage create={create} />
        </div>

        <div className="gutter pointer-events-none relative flex h-full flex-col justify-between pt-20 pb-6 md:pb-10">
          <div>
            <h2 id="skills-title" className="display title">Skills</h2>
            <p className="mt-3 max-w-[30ch] max-md:hidden">Take the lens apart. Every ring is something the light has to pass through.</p>
          </div>
          <ul className="pointer-events-auto w-fit max-w-full">
            {skillGroups.map((g, i) => (
              <li key={g.name}>
                <button
                  type="button"
                  aria-expanded={i === active}
                  onClick={() => choose(i)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && choose(i)}
                  onFocus={() => choose(i)}
                  className={`block py-0.5 text-left font-display text-[clamp(1.5rem,3.4vw,3.4rem)] leading-[1.08] font-extrabold tracking-[-0.02em] transition-[font-stretch,opacity] duration-500 ${i === active ? "[font-stretch:125%]" : "opacity-55 [font-stretch:80%]"}`}
                >
                  {g.name}
                </button>
                <div className={`grid transition-[grid-template-rows] duration-500 ${i === active ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`} inert={i !== active}>
                  <ul className="flex min-h-0 flex-wrap gap-x-5 gap-y-1 overflow-hidden text-[1.05em]">
                    {g.skills.map((s, k) => <li key={k} className="py-1.5"><Copy>{s}</Copy></li>)}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
