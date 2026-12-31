"use client";

import { useRef } from "react";
import { experience, experienceNote, links } from "@/content/site";
import { Copy } from "@/components/ui/Copy";
import { Garden } from "@/components/garden/Garden";
import { Latent } from "@/components/ui/Latent";
import { MagneticLink } from "@/components/ui/Magnetic";
import { gsap, useGSAP } from "@/lib/motion";

export function Experience() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      // Not on phones: there the titles wrap, and stretching them would change the height of the page.
      gsap.matchMedia().add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>(".role").forEach((el) => {
          gsap.fromTo(el, { fontStretch: "55%" }, {
            fontStretch: "135%",
            ease: "none",
            scrollTrigger: { trigger: el, start: "top 95%", end: "top 40%", scrub: 0.4 },
          });
        });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="experience" data-mood="wind" data-bar="room" aria-labelledby="experience-title" className="relative pt-[16vh]">
      <div className="gutter">
        <div className="grid items-end gap-8 md:grid-cols-12">
          <h2 id="experience-title" className="display title md:col-span-12">Experience</h2>
          <div className="md:col-span-9 md:col-start-4">
            <Latent>
              {experienceNote.map((line) => <span key={line} className="block not-first:mt-[0.45em]">{line}</span>)}
            </Latent>
          </div>
        </div>
        <ol className="mt-[8vh]">
          {experience.map((r, i) => (
            <li key={i} className="grid gap-x-12 gap-y-4 border-t-2 border-lit py-10 md:grid-cols-12">
              <h3 className="role text-[clamp(2.2rem,6vw,6.4rem)] leading-[0.95] font-extrabold tracking-[-0.03em] [font-stretch:110%] md:col-span-12"><Copy>{r.title}</Copy></h3>
              <p className="text-[1.15em] font-semibold md:col-span-3"><Copy>{r.company}</Copy></p>
              <p className="md:col-span-3"><Copy>{r.dates}</Copy></p>
              <p className="max-w-[56ch] md:col-span-6"><Copy>{r.summary}</Copy></p>
            </li>
          ))}
        </ol>
        <div className="grid items-end gap-x-12 border-t-2 border-lit md:grid-cols-12">
          <div className="flex flex-wrap items-center gap-6 pt-10 pb-10 md:col-span-5 md:self-start">
            {links.linkedin ? (
              <MagneticLink href={links.linkedin} target="_blank" rel="noreferrer" className="btn-solid">Connect on LinkedIn</MagneticLink>
            ) : (
              <span className="slot !inline-flex min-h-[3.25rem] items-center !px-4">Your LinkedIn link</span>
            )}
            <p className="max-w-[40ch] text-dim">The full history lives on LinkedIn.</p>
          </div>
          <Garden seed={12} className="h-[36vh] w-full md:col-span-7 md:h-[58vh]" />
        </div>
      </div>
    </section>
  );
}
