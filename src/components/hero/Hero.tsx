"use client";

import { useEffect, useRef, useState } from "react";
import { Stage } from "@/components/ui/Stage";
import { gsap, useGSAP } from "@/lib/motion";
import { room } from "@/lib/room";
import { hero } from "./state";
import { person } from "@/content/site";

const create = async (canvas: HTMLCanvasElement) => (await import("./scene")).createHero(canvas);
const SEEN = "darkroom-seen";

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const intro = useRef<gsap.core.Timeline | null>(null);
  const start = useRef({ made: false, seen: false });
  const [failed, setFailed] = useState(false);

  useGSAP(
    () => {
      // Scrolling away leaves the print in the developer too long.
      gsap.to(".hero-copy", {
        autoAlpha: 0,
        y: -60,
        ease: "none",
        scrollTrigger: {
          trigger: root.current,
          start: "top top",
          end: "60% top",
          scrub: true,
        },
      });
      gsap.to({}, {
        scrollTrigger: {
          trigger: root.current,
          start: "10% top",
          end: "92% top",
          onUpdate: (self) => { hero.over = self.progress * 1.05; },
        },
      });
    },
    { scope: root },
  );

  const develop = () => {
    let quick = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      quick ||= sessionStorage.getItem(SEEN) === "1";
      sessionStorage.setItem(SEEN, "1");
    } catch {}
    const tl = gsap.timeline();
    if (quick) {
      tl.to(hero, { lamp: 1, duration: 0.4 }).to(room, { develop: 1, duration: 0.8 }, 0);
    } else {
      // The safelight strikes, then the print comes up.
      tl.to(hero, { lamp: 0.5, duration: 0.06, delay: 0.25 })
        .to(hero, { lamp: 0.08, duration: 0.12 })
        .to(hero, { lamp: 0.65, duration: 0.05, delay: 0.16 })
        .to(hero, { lamp: 0.3, duration: 0.1 })
        .to(hero, { lamp: 1, duration: 0.9, ease: "power2.out" })
        .to(room, { develop: 1, duration: 3, ease: "sine.inOut" }, "-=0.5");
    }
    intro.current = tl;
  };

  // The print waits in the dark until someone is there to see it come up.
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      start.current.seen = true;
      if (start.current.made) develop();
      io.disconnect();
    }, { threshold: 0.35 });
    io.observe(root.current!);
    return () => io.disconnect();
  }, []);

  // Any sign of impatience fast-forwards the intro.
  useEffect(() => {
    const skip = () => intro.current?.timeScale(5);
    const events = ["wheel", "keydown", "pointerdown", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, skip, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, skip));
  }, []);

  return (
    <section ref={root} id="top" data-bar="print" className="relative h-[150svh]" aria-label="A print of my name">
      <div className="sticky top-0 h-svh overflow-hidden bg-[radial-gradient(circle_at_50%_25%,#cfdc72,#b9cc4c_30%,#ff6b2c_70%,#64294f)]">
        <h1
          className={
            failed
              ? "display gutter absolute text-on-flood inset-x-0 top-[14svh] text-[clamp(3rem,min(15vw,30svh),20rem)] uppercase"
              : "sr-only"
          }
        >
          {person.name}
        </h1>
        {!failed && (
          <div className="absolute inset-0">
            <Stage create={create} onReady={() => { start.current.made = true; if (start.current.seen) develop(); }} onFail={() => setFailed(true)} />
          </div>
        )}
        <div className="hero-copy gutter absolute text-on-flood inset-x-0 bottom-0 flex flex-col gap-6 pb-8 md:flex-row md:items-end md:justify-between md:pb-10">
          <p className="max-w-[25ch] text-[clamp(1.35rem,2.3vw,2.15rem)] leading-[1.12] font-medium">
            <dfn className="not-italic">Developer:</dfn> the thing that turns a blank sheet into a picture.
          </p>
        </div>
      </div>
    </section>
  );
}
