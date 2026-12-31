"use client";

import { useEffect, useRef } from "react";

const GLYPHS = "abdeghnopqsuxz0234789/<>{}*";

/** Text that resolves out of noise whenever it changes. */
export function Scramble({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = text;
      return;
    }
    const start = performance.now();
    let raf = 0;
    const run = (now: number) => {
      const done = ((now - start) / 550) * text.length;
      el.textContent = [...text]
        .map((c, i) => (i < done || c === " " ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
        .join("");
      if (done < text.length) raf = requestAnimationFrame(run);
    };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [text]);

  return (
    <>
      <span className="sr-only">{text}</span>
      {/* The padding keeps tall noise glyphs inside the box, so none leave specks behind. */}
      <span ref={ref} aria-hidden className="-my-[0.35em] inline-block py-[0.35em] will-change-transform">{text}</span>
    </>
  );
}
