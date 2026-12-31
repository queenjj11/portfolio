"use client";

import { useRef } from "react";
import { links, person } from "@/content/site";
import { MagneticLink } from "@/components/ui/Magnetic";
import { gsap, useGSAP } from "@/lib/motion";
import { contact, fileName, headline, sections, summary } from "@/lib/resume";
import { plain } from "@/lib/todo";

/** Set on the elements themselves, so the dark text here can never be left without its light background. */
const TIDE = "var(--tide, #ffa08a)";

const href = links.resumeFile || "/resume.pdf";

export function Resume() {
  const root = useRef<HTMLElement>(null);
  const print = useRef<HTMLDivElement>(null);
  const grab = useRef(false);

  // The print hangs from a clip: a damped pendulum pushed by the pointer and by scrolling.
  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const el = print.current!;
      let angle = -7, speed = 0, lastX = 0, lastScroll = scrollY, visible = false;
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
      io.observe(el);

      const move = (e: PointerEvent) => {
        if (!visible) return;
        const r = el.parentElement!.getBoundingClientRect();
        if (grab.current) {
          const a = (Math.atan2(-(e.clientX - r.left - r.width / 2), Math.max(80, e.clientY - r.top)) * 180) / Math.PI;
          speed = (a - angle) * 12;
          angle = gsap.utils.clamp(-50, 50, a);
        } else if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) {
          speed -= gsap.utils.clamp(-14, 14, e.clientX - lastX) * 0.5;
        }
        lastX = e.clientX;
      };
      const drop = () => { grab.current = false; };
      // A tap is a nudge. Dragging is left to the mouse so touch can still scroll.
      const nudge = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") speed += e.clientX < innerWidth / 2 ? -90 : 90;
      };
      el.addEventListener("pointerdown", nudge);
      const tick = (_: number, ms: number) => {
        const dt = Math.min(ms / 1000, 0.033);
        const ds = scrollY - lastScroll;
        lastScroll = scrollY;
        if (!visible) return;
        if (!grab.current) {
          speed += gsap.utils.clamp(-60, 60, ds) * 0.1;
          speed += (-angle * 26 - speed * 1.5) * dt;
          angle += speed * dt;
        }
        el.style.transform = `perspective(1600px) rotateZ(${angle}deg) rotateY(${gsap.utils.clamp(-16, 16, speed * 0.14)}deg)`;
      };
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerup", drop);
      window.addEventListener("pointercancel", drop);
      gsap.ticker.add(tick);
      return () => {
        io.disconnect();
        el.removeEventListener("pointerdown", nudge);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", drop);
        window.removeEventListener("pointercancel", drop);
        gsap.ticker.remove(tick);
      };
    },
    { scope: root },
  );

  return (
    <section ref={root} id="resume" data-bar="tide" aria-labelledby="resume-title" className="relative overflow-clip text-on-flood" style={{ backgroundColor: TIDE }}>
      <div className="gutter grid gap-x-12 gap-y-14 pt-[14vh] lg:grid-cols-12">
        <div className="lg:col-span-5 lg:pb-[14vh]">
          <h2 id="resume-title" className="display text-[clamp(2.6rem,7.4vw,8.4rem)]">Résumé</h2>
          <p className="mt-8 max-w-[34ch] text-[1.15em] font-medium">
            It is hanging up to dry. Give it a push if you like, or take a copy with you.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <MagneticLink href={href} download={`${fileName}.pdf`} className="!border-on-flood bg-on-flood hover:!text-(--on-fill) focus-visible:!text-(--on-fill)" style={{ color: TIDE }}>Download the PDF</MagneticLink>
            {!links.resumeFile && <MagneticLink href="/resume.docx" download={`${fileName}.docx`}>Download for Word</MagneticLink>}
          </div>
          <p className="mt-5"><a href={href} target="_blank" rel="noreferrer" className="link font-semibold">Open the PDF in a new tab</a></p>
        </div>
        <div className="relative mx-auto w-full max-w-[34rem] pb-[12vh] lg:col-span-6 lg:col-start-7 lg:-mt-[9vh]">
          <div aria-hidden className="absolute top-3 left-1/2 h-[3px] w-[200vw] -translate-x-1/2 -rotate-1 bg-on-flood" />
          <div
            ref={print}
            data-cursor="Give it a push"
            onPointerDown={(e) => { if (e.pointerType === "mouse") grab.current = true; }}
            className="relative origin-top cursor-grab select-none active:cursor-grabbing"
          >
            <div aria-hidden className="absolute top-0 left-1/2 z-10 h-12 w-7 -translate-x-1/2 bg-on-flood after:absolute after:inset-x-1.5 after:top-2 after:h-1.5 after:rounded-full after:bg-tide" />
            <div className="pt-8">
              {links.resumeFile ? (
                <object data={`${links.resumeFile}#toolbar=0&view=FitH`} type="application/pdf" aria-label="Résumé preview" className="pointer-events-none aspect-[1/1.414] w-full bg-white">
                  <p className="p-8 text-black">Your browser cannot show PDFs here. Use the download button instead.</p>
                </object>
              ) : (
                <Preview />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The top of the résumé, set as a sheet of paper. Sizes are the PDF's own, in 595ths of the sheet. */
const pt = (n: number) => `${(n / 595) * 100}cqw`;
function Preview() {
  return (
    <div className="@container aspect-[1/1.414] overflow-hidden bg-[#fbfaf8] text-[#1a1514] shadow-[0_40px_70px_-20px_rgb(34_10_32/0.6)]">
      <div className="leading-[1.35]" style={{ padding: `${pt(40)} ${pt(46)}`, fontSize: pt(9.8) }}>
        <p className="font-display leading-none font-extrabold tracking-[-0.03em]" style={{ fontSize: pt(30) }}>{person.name}</p>
        <p className="font-bold text-[#b3200a]" style={{ fontSize: pt(11.5), marginTop: pt(5) }}>{headline}</p>
        <p className="whitespace-pre-wrap" style={{ marginTop: pt(3) }}>{[plain(person.location), ...contact.map((c) => c.label)].join("   ")}</p>
        <p style={{ marginTop: pt(8) }}>{summary}</p>
        {sections.map((sec) => (
          <div key={sec.title} style={{ marginTop: pt(10) }}>
            <h3 className="border-b border-[#b3200a] font-extrabold text-[#b3200a]" style={{ fontSize: pt(12), marginBottom: pt(4) }}>{sec.title}</h3>
            {sec.entries.map((e, i) => (
              <div key={i} style={{ marginBottom: pt(e.bullets ? 5 : 1.5) }}>
                {e.title && (
                  <p className="flex justify-between gap-[2cqw]">
                    <span><span className="font-bold">{e.title}{e.detail && ":"}</span> {e.detail}</span>
                    {e.date && <span className="shrink-0">{e.date}</span>}
                  </p>
                )}
                {e.note && <p>{e.note}</p>}
                {e.bullets && <ul className="list-disc" style={{ paddingLeft: pt(11) }}>{e.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
