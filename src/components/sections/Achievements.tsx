"use client";

import { useRef } from "react";
import { achievements } from "@/content/site";
import { Copy } from "@/components/ui/Copy";
import { damp, gsap, useFinePointer, useGSAP } from "@/lib/motion";
import { room } from "@/lib/room";
import { plain } from "@/lib/todo";

const ZOOM = 1.75;
const LOUPE = 300;

export function Achievements() {
  const root = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const loupe = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const fine = useFinePointer();

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference) and (min-width: 768px)", () => {
        gsap.utils.toArray<HTMLElement>(".strip").forEach((s, i) => {
          gsap.fromTo(s, { xPercent: i % 2 ? 9 : -9 }, {
            xPercent: 0,
            ease: "power1.out",
            scrollTrigger: { trigger: s, start: "top bottom", end: "top 45%", scrub: 0.5 },
          });
        });
      });

      if (!fine) return;
      // A loupe over the light table: the same sheet, enlarged, seen through a circle.
      let shown = 0, x = 0, y = 0;
      const tick = (_: number, ms: number) => {
        const r = sheet.current!.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        const tx = room.x - r.left, ty = room.y - r.top;
        const over = tx > 0 && ty > 0 && tx < r.width && ty < r.height;
        const dt = Math.min(ms / 1000, 0.05);
        if (over && shown < 0.02) { x = tx; y = ty; }
        shown = damp(shown, over ? 1 : 0, 12, dt);
        x = damp(x, tx, 22, dt);
        y = damp(y, ty, 22, dt);
        loupe.current!.style.transform = `translate3d(${x - LOUPE / 2}px, ${y - LOUPE / 2}px, 0) scale(${shown})`;
        inner.current!.style.width = `${r.width}px`;
        inner.current!.style.transform = `translate3d(${LOUPE / 2 - x * ZOOM}px, ${LOUPE / 2 - y * ZOOM}px, 0) scale(${ZOOM})`;
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
    { scope: root, dependencies: [fine] },
  );

  return (
    <section ref={root} id="achievements" data-bar="flood" aria-labelledby="achievements-title" className="relative z-20 overflow-x-clip bg-flood py-[14vh] text-on-flood">
      <div className="gutter mb-[7vh] flex flex-wrap items-end justify-between gap-6">
        <h2 id="achievements-title" className="display text-[clamp(1.6rem,8.4vw,9.4rem)]">Achievements</h2>
        <p className="max-w-[34ch] font-medium">Everything on one contact sheet.{fine && " Move the loupe over a frame to read it closely."}</p>
      </div>
      <div ref={sheet} className="gutter relative">
        <Sheet />
        {fine && (
          <div
            ref={loupe}
            aria-hidden
            inert
            className="loupe pointer-events-none absolute top-0 left-0 z-10 overflow-hidden rounded-full border-[10px] border-[#220a20] bg-white shadow-[0_24px_60px_rgb(34_10_32/0.55)]"
            style={{ width: LOUPE, height: LOUPE, transform: "scale(0)", contain: "strict" }}
          >
            <div ref={inner} className="gutter absolute -top-[10px] -left-[10px] origin-top-left"><Sheet /></div>
          </div>
        )}
      </div>
    </section>
  );
}

function Sheet() {
  return (
    <div className="space-y-6 md:space-y-8">
      {achievements.map((group, g) => (
        <section key={group.strip} aria-label={group.strip} className="strip bg-[var(--film)] text-[var(--film-ink)]" style={{ rotate: `${[-0.5, 0.35, -0.2][g % 3]}deg` }}>
          <Sprockets />
          <div className="flex items-baseline justify-between px-4 font-display text-sm font-bold md:px-6">
            <h3 className="text-base">{group.strip}</h3>
            <span aria-hidden>Safelight 5063</span>
          </div>
          <ul className={`grid grid-cols-1 gap-2.5 px-4 py-2 min-[480px]:grid-cols-2 md:px-6 ${group.items.length === 5 ? "lg:grid-cols-5 lg:max-xl:*:aspect-auto" : "lg:grid-cols-4"}`}>
            {group.items.map((a, i) => (
              <li key={i} className="relative flex aspect-[3/2] flex-col justify-between bg-[var(--film-pic)] p-4 text-[var(--film-text)] max-[479px]:aspect-[3/1] min-[480px]:max-lg:last:odd:col-span-2 min-[480px]:max-lg:last:odd:aspect-[3/1]">
                <p className="font-display text-[clamp(1.05rem,1.55vw,1.75rem)] leading-[1.05] font-extrabold">
                  {a.url ? (
                    <a href={a.url} target="_blank" rel="noreferrer" className="link after:absolute after:inset-0">{plain(a.title)}</a>
                  ) : (
                    <Copy>{a.title}</Copy>
                  )}
                </p>
                <p className="flex flex-wrap justify-between gap-2 text-base leading-tight">
                  <span><Copy>{a.issuer}</Copy></span>
                  <span><Copy>{a.year}</Copy></span>
                </p>
                {a.pick && (
                  <svg aria-label="My pick" role="img" viewBox="0 0 300 200" preserveAspectRatio="none" className="pointer-events-none absolute -inset-3 size-[calc(100%+1.5rem)] overflow-visible">
                    <path d="M44 12C120 0 262-2 288 18c14 34 12 124 0 160-54 18-214 20-276 4C-2 146 0 56 14 20 62 4 150 2 216 12" fill="none" stroke="var(--pencil)" strokeWidth="6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  </svg>
                )}
              </li>
            ))}
          </ul>
          <Sprockets />
        </section>
      ))}
    </div>
  );
}

const Sprockets = () => (
  <div aria-hidden className="h-8" style={{ background: "repeating-linear-gradient(90deg, transparent 0 12px, var(--sheet-bg) 12px 26px, transparent 26px 34px) 0 50% / 100% 13px no-repeat" }} />
);
