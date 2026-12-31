"use client";

import { useRef, useState } from "react";
import type { Bed } from "@/components/flora/scene";
import { Stage } from "@/components/ui/Stage";

/** A bed of lilies, hibiscus, lotus, orchids and birds of paradise that opens as it is scrolled into view. Click to plant another. */
export function Garden({ seed, className = "" }: { seed: number; className?: string }) {
  const bed = useRef<Bed | null>(null);
  const [create] = useState(() => async (canvas: HTMLCanvasElement) => (await import("@/components/flora/scene")).createBed(canvas, seed));
  const plant = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    bed.current?.plant((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };
  return (
    <div aria-hidden data-cursor="Plant a flower" onClick={plant} className={className}>
      <Stage create={create} onReady={(s) => { bed.current = s as Bed; }} />
    </div>
  );
}
