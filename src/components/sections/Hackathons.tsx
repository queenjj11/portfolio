"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { hackathons, type Hackathon } from "@/content/site";
import { MagneticLink } from "@/components/ui/Magnetic";
import { gsap, useGSAP } from "@/lib/motion";

export function Hackathons() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      // Each picture is a slide in a projector: thrown out of focus, then pulled sharp as it is scrolled in.
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>(".entry").forEach((entry) => {
          const scrollTrigger = { trigger: entry, start: "top 92%", end: "top 28%", scrub: 0.5 };
          gsap.fromTo(entry.querySelector(".slide"), { filter: "blur(22px) brightness(1.9)", scale: 1.12 }, { filter: "blur(0px) brightness(1)", scale: 1, ease: "power2.out", scrollTrigger });
          gsap.fromTo(entry.querySelector(".spill"), { opacity: 0 }, { opacity: 0.6, ease: "none", scrollTrigger });
        });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="hackathons" data-mood="fall" data-bar="fall" aria-labelledby="hackathons-title" className="relative overflow-x-clip py-[14vh]">
      <div className="gutter">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 id="hackathons-title" className="display text-[clamp(min(2.2rem,9.6vw),8.4vw,9.4rem)]">Hackathons</h2>
          <p className="max-w-[34ch] font-medium">Four problems in four months of 2026. Each one ended with something that runs.</p>
        </div>
        <ol className="mt-[9vh] space-y-[16vh]">
          {hackathons.map((h, i) => <Entry key={h.project} h={h} flip={i % 2 === 1} />)}
        </ol>
      </div>
    </section>
  );
}

function Entry({ h, flip }: { h: Hackathon; flip: boolean }) {
  return (
    <li className="entry grid items-start gap-x-12 gap-y-8 lg:grid-cols-12">
      <div className={`lg:sticky lg:top-24 lg:col-span-7 ${flip ? "lg:order-2" : ""}`}>
        <Screen h={h} />
      </div>
      <div className="lg:col-span-5">
        <p className="font-semibold">{h.event}</p>
        <p className="text-dim">{h.organiser}, {h.date}</p>
        <h3 className="mt-4 text-[clamp(2.4rem,5vw,5.4rem)] leading-[0.95] font-extrabold tracking-[-0.03em]">{h.project}</h3>
        <p className={`mt-5 font-semibold ${h.placed ? "bg-beam px-4 py-3 text-on-beam" : ""}`}>{h.result}</p>
        <dl className="mt-6 space-y-5">
          <Fact term="The problem">{h.problem}</Fact>
          <Fact term="What we built">{h.solution}</Fact>
          <Fact term="Who">{h.team}</Fact>
        </dl>
        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1 font-semibold" aria-label="Built with">
          {h.tech.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <div className="mt-7 flex flex-wrap gap-3">
          <MagneticLink href={h.github} target="_blank" rel="noreferrer" aria-label={`Source on GitHub: ${h.project}`}>Source on GitHub</MagneticLink>
          {h.video && (
            <MagneticLink href={`https://youtu.be/${h.video.id}`} target="_blank" rel="noreferrer" aria-label={`Watch on YouTube: ${h.project}`}>Watch on YouTube</MagneticLink>
          )}
        </div>
      </div>
    </li>
  );
}

const Fact = ({ term, children }: { term: string; children: React.ReactNode }) => (
  <div>
    <dt className="font-display font-bold">{term}</dt>
    <dd className="mt-1 max-w-[58ch] leading-snug">{children}</dd>
  </div>
);

/** The projected picture. Nothing is requested from YouTube until someone presses play. */
function Screen({ h }: { h: Hackathon }) {
  const [playing, setPlaying] = useState(false);
  return (
    <figure className="relative">
      {/* Light spilling off the screen into the room. */}
      <Image src={h.image} alt="" aria-hidden width={1280} height={720} sizes="64px" className="spill pointer-events-none absolute inset-0 size-full scale-110 opacity-60 blur-3xl [[data-lights=on]_&]:hidden" />
      <div className="relative aspect-video overflow-hidden bg-black">
        {playing && h.video ? (
          <iframe
            // Keyboard focus moves from the button into the player that replaced it.
            ref={(el) => el?.focus()}
            src={`https://www.youtube-nocookie.com/embed/${h.video.id}?autoplay=1&rel=0`}
            title={`${h.project} prototype video`}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 size-full"
          />
        ) : (
          <>
            <Image src={h.image} alt={h.alt} fill sizes="(min-width: 1024px) 57vw, 92vw" className="slide object-cover" />
            {h.video && (
              <button
                type="button"
                onClick={() => setPlaying(true)}
                data-cursor="Play the video"
                aria-label={`Play the prototype, ${h.video.length}: ${h.project}`}
                className="absolute inset-0 flex items-end p-3 md:p-5"
              >
                <span className="flex min-h-11 items-center gap-3 bg-[#fffbe9] px-4 py-2 font-semibold text-[#220a20]">
                  <svg aria-hidden viewBox="0 0 12 14" className="h-4 fill-current"><path d="M0 0l12 7-12 7z" /></svg>
                  Play the prototype, {h.video.length}
                </span>
              </button>
            )}
          </>
        )}
      </div>
      {h.caption && <figcaption className={`relative mt-3 text-dim ${playing ? "invisible" : ""}`}>{h.caption}</figcaption>}
    </figure>
  );
}
