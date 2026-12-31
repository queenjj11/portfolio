"use client";

import { useRef } from "react";
import { sea } from "@/components/sea/state";
import { Stage } from "@/components/ui/Stage";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/motion";

const create = async (canvas: HTMLCanvasElement) => (await import("@/components/sea/scene")).createSea(canvas);

/** An interlude between Experience and GitHub. The boat from the first screen has made it out to sea, and the tide comes in. */
export function HighTide() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      ScrollTrigger.create({
        trigger: root.current,
        start: "top 60%",
        end: "bottom bottom",
        onUpdate: (self) => { sea.at = self.progress; },
      });
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.to(".tide-copy", {
          autoAlpha: 0,
          y: -50,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "43% bottom", end: "68% bottom", scrub: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="tide" data-bar="sky" aria-labelledby="tide-title" className="relative h-[250svh] motion-reduce:h-svh">
      <div className="sticky top-0 h-svh overflow-hidden bg-[linear-gradient(var(--room),var(--tide)_55%,var(--lamp)_60%,#1d6f70_60.2%,#12303a)]">
        <div className="absolute inset-0">
          <Stage create={create} maxDpr={1.5} />
        </div>
        <div aria-hidden className="tide-copy sky-shade absolute inset-x-0 top-0 -bottom-14" />
        <div className="tide-copy over-sky gutter relative pt-[15svh]">
          <h2 id="tide-title" className="display title">High tide</h2>
          <p className="mt-5 max-w-[32ch] text-[clamp(1.15rem,1.6vw,1.6rem)] leading-snug font-medium">
            The boat from the top of the page made it out to sea. Keep scrolling and watch the water. <a href="#river" className="link">Sail it again</a>
          </p>
        </div>
      </div>
    </section>
  );
}
