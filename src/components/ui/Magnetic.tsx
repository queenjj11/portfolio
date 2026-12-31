"use client";

import { useRef } from "react";
import { gsap, useFinePointer, useReducedMotion } from "@/lib/motion";

type Props = Omit<React.ComponentProps<"a">, "ref"> & { strength?: number };

/** A link-button that leans towards the pointer and fills from where it was entered. */
export function MagneticLink({ strength = 0.3, className = "", ...props }: Props) {
  const ref = useRef<HTMLAnchorElement>(null);
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const magnetic = fine && !reduced;

  const setOrigin = (e: React.PointerEvent) => {
    const el = ref.current!;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  const lean = (e: React.PointerEvent) => {
    if (!magnetic) return;
    const r = ref.current!.getBoundingClientRect();
    gsap.to(ref.current, {
      x: (e.clientX - r.left - r.width / 2) * strength,
      y: (e.clientY - r.top - r.height / 2) * strength,
      duration: 0.4,
      ease: "power3.out",
    });
  };
  const release = (e: React.PointerEvent) => {
    setOrigin(e);
    if (magnetic) gsap.to(ref.current, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, 0.35)" });
  };

  return (
    <a
      {...props}
      ref={ref}
      className={`btn ${className}`}
      onPointerEnter={setOrigin}
      onPointerMove={lean}
      onPointerLeave={release}
    />
  );
}
