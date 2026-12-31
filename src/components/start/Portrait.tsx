"use client";

import { useCallback, useRef, useState } from "react";
import { Stage } from "@/components/ui/Stage";
import { person } from "@/content/site";
import type { PortraitScene } from "./scene";

const create = async (canvas: HTMLCanvasElement) => (await import("./scene")).createPortrait(canvas);

/**
 * The headshot, standing in the river and dissolving into it. Moving over it
 * shines a light through to a skeleton made of this site's own code; pressing
 * it opens the light all the way.
 */
export function Portrait({ className = "" }: { className?: string }) {
  const root = useRef<HTMLElement>(null);
  const scene = useRef<PortraitScene | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  const point = (e: React.PointerEvent) => {
    const r = root.current!.getBoundingClientRect();
    scene.current?.point({ x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height });
  };
  const away = useCallback(() => scene.current?.point(null), []);
  const toggle = () => {
    scene.current?.reveal(!open);
    setOpen(!open);
  };

  return (
    <figure ref={root} className={`portrait ${className}`}>
      {failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- only shown without WebGL
        <img src={person.photo} alt={`Portrait of ${person.name}`} />
      ) : (
        <>
          <Stage create={create} onReady={(s) => { scene.current = s as PortraitScene; }} onFail={() => setFailed(true)} maxDpr={1.5} minDpr={1} />
          <button
            type="button"
            aria-pressed={open}
            aria-label={`Portrait of ${person.name}. Show the skeleton made of code underneath.`}
            data-torch
            onClick={toggle}
            onPointerMove={point}
            onPointerDown={point}
            onPointerLeave={away}
            onPointerCancel={away}
          />
        </>
      )}
    </figure>
  );
}
