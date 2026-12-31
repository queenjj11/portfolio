"use client";

import { useEffect, useRef } from "react";
import { about, person } from "@/content/site";
import { Copy } from "@/components/ui/Copy";
import { Garden } from "@/components/garden/Garden";
import { Latent } from "@/components/ui/Latent";
import { gsap, useGSAP } from "@/lib/motion";
import { drawPhotogram } from "@/lib/photogram";

export function About() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".word",
          { opacity: 0.13, filter: "blur(7px)" },
          {
            opacity: 1,
            filter: "blur(0px)",
            stagger: 0.12,
            ease: "none",
            scrollTrigger: { trigger: ".statement", start: "top 78%", end: "bottom 50%", scrub: 0.6 },
          },
        );
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="about" data-mood="pond" data-bar="room" aria-labelledby="about-title" className="relative pt-[12vh]">
      <div className="gutter">
        <h2 id="about-title" className="mb-8 text-2xl font-bold">About me</h2>
        <p className="statement font-display text-[clamp(2.1rem,6.1vw,6.75rem)] leading-[0.98] font-bold tracking-[-0.03em]">
          <span className="sr-only">{about.statement}</span>
          <span aria-hidden>
            {about.statement.split(" ").map((w, i) => (
              <span key={i} className="word inline-block whitespace-pre">{w} </span>
            ))}
          </span>
        </p>
        <div className="mt-[12vh] grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <Latent>{about.hiddenNote}</Latent>
          </div>
          <div className="space-y-6 text-[clamp(1.15rem,1.6vw,1.6rem)] leading-[1.45] md:col-span-6 md:col-start-7">
            <p><Copy>{about.bio}</Copy></p>
            <p>
              Based in <Copy>{person.location}</Copy>. Looking for <Copy>{person.availability}</Copy>.
            </p>
          </div>
        </div>
      </div>
      <TestStrip />
    </section>
  );
}

/** Short exposures leave the paper bright; long ones take it to black. */
const EXPOSURES = [
  { seconds: 2, veil: "var(--flood)", alpha: 0.88, text: "var(--strip-dark)" },
  { seconds: 4, veil: "var(--flood)", alpha: 0.64, text: "var(--strip-second)" },
  { seconds: 8, veil: "var(--strip-ink)", alpha: 0.3, text: "var(--strip-light)" },
  { seconds: 16, veil: "var(--strip-ink)", alpha: 0.62, text: "var(--strip-light)" },
  { seconds: 32, veil: "var(--strip-ink)", alpha: 0.88, text: "var(--strip-light)" },
];

/** One picture exposed in steps. Each step is something I care about. */
function TestStrip() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current!;
    c.width = 1800;
    c.height = 800;
    drawPhotogram(c.getContext("2d")!, 1800, 800, 7);
  }, []);

  return (
    <div className="mt-[16vh]">
      <div className="gutter grid items-end gap-x-12 md:grid-cols-12">
        <h3 className="pb-8 text-[clamp(1.6rem,3vw,3rem)] leading-tight font-bold md:col-span-5">
          What I keep coming back to, from a short exposure to a long one
        </h3>
        <Garden seed={3} className="h-[34vh] w-full md:col-span-7 md:h-[52vh]" />
      </div>
      <div data-bar="flood" className="relative bg-flood">
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full object-cover opacity-80 mix-blend-multiply" />
        <ul className="relative flex flex-col md:h-[72vh] md:min-h-[30rem] md:flex-row">
          {about.interests.map((it, i) => {
            const step = EXPOSURES[Math.min(i, EXPOSURES.length - 1)];
            return (
              <li
                key={i}
                tabIndex={0}
                className="group relative flex min-h-36 min-w-0 flex-1 flex-col justify-between gap-6 p-5 transition-[flex-grow] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] hover:flex-[2.6] focus:flex-[2.6] md:p-6"
                style={{ color: step.text }}
              >
                <div aria-hidden className="absolute inset-0" style={{ background: step.veil, opacity: step.alpha }} />
                <span className="relative font-display text-xl font-bold">{step.seconds} s</span>
                <div className="relative">
                  <p className="font-display text-[clamp(1.35rem,2vw,2.2rem)] leading-[1.05] font-extrabold"><Copy>{it.title}</Copy></p>
                  <p className="mt-3 max-w-[34ch] transition-opacity duration-500 md:opacity-0 md:group-hover:opacity-100 md:group-focus:opacity-100">
                    <Copy>{it.note}</Copy>
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
