import { trayFrag } from "./shaders";

/** Keyword widths a canvas understands, narrow to wide. Anybody covers all of them. */
const STRETCH = [
  "ultra-condensed", "extra-condensed", "condensed", "semi-condensed",
  "normal", "semi-expanded", "expanded", "extra-expanded",
] as const;

type Box = { x: number; y: number; w: number; h: number };

/** Picks the font width whose natural shape is closest to the box, then fits it exactly. */
function fitLine(ctx: CanvasRenderingContext2D, text: string, family: string, box: Box) {
  const em = 200;
  const measure = (stretch?: (typeof STRETCH)[number]) => {
    ctx.font = `900 ${em}px ${family}`;
    if (stretch && "fontStretch" in ctx) ctx.fontStretch = stretch;
    const m = ctx.measureText(text);
    return { stretch, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h: m.actualBoundingBoxAscent, left: m.actualBoundingBoxLeft };
  };
  const target = box.w / box.h;
  const best = STRETCH.map(measure).reduce((a, b) =>
    Math.abs(Math.log(b.w / b.h / target)) < Math.abs(Math.log(a.w / a.h / target)) ? b : a,
  );
  measure(best.stretch);
  ctx.save();
  ctx.translate(box.x, box.y + box.h);
  ctx.scale(box.w / best.w, box.h / best.h);
  ctx.fillText(text, best.left, 0);
  ctx.restore();
  if ("fontStretch" in ctx) ctx.fontStretch = "normal";
}

/**
 * Draws the exposure: the name in the red channel, and in the green channel the
 * GLSL that is rendering it, which the visitor finds with the light.
 */
export function drawSheet(canvas: HTMLCanvasElement, w: number, h: number, scale: number, lines: [string, string], family: string) {
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "lighter";

  const phone = w < 768;
  const side = Math.min(Math.max(w * 0.04, 20), 72);
  const top = phone ? 92 : 104;
  const bottom = phone ? 290 : Math.max(190, h * 0.23);
  const gap = phone ? 14 : Math.max(14, h * 0.022);
  const room = Math.max(160, h - top - bottom - gap);
  const first = room * 0.58;

  ctx.fillStyle = "#f00";
  fitLine(ctx, lines[0], family, { x: side, y: top, w: w - side * 2, h: first });
  fitLine(ctx, lines[1], family, { x: side, y: top + first + gap, w: w - side * 2, h: room - first });

  ctx.fillStyle = "#0f0";
  const size = phone ? 10 : 13;
  ctx.font = `500 ${size}px ui-monospace, Menlo, Consolas, monospace`;
  const source = trayFrag.split("\n").map((l) => l.trim()).filter(Boolean).join("  ");
  const perRow = Math.ceil(w / (size * 0.6));
  for (let row = 0, y = size; y < h + size; row++, y += size * 1.45) {
    const at = (row * perRow) % source.length;
    ctx.fillText((source + source).slice(at, at + perRow), 0, y);
  }
  ctx.globalCompositeOperation = "source-over";
}
