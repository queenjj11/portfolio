"use client";

import { Stage } from "@/components/ui/Stage";

const create = async (canvas: HTMLCanvasElement) => (await import("./scene")).createLiving(canvas);

/**
 * The water behind the page. One canvas for every section marked `data-mood`,
 * loaded once the visitor starts to scroll. Without WebGL the page keeps its
 * plain background.
 */
export function Living() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      <Stage create={create} maxDpr={1} defer />
    </div>
  );
}
