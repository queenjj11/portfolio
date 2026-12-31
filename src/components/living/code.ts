import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from "three";
import { trayFrag } from "@/components/hero/shaders";
import { projects, hackathons } from "@/content/site";
import { isTodo } from "@/lib/todo";

export const CODE = { cols: 48, rows: 40 };

/**
 * The water itself: columns of characters, read downwards. All of it is real,
 * from this site's own shader, its commands, and the projects on the page.
 */
export function drawCode() {
  const cell = 26;
  const c = document.createElement("canvas");
  c.width = CODE.cols * cell;
  c.height = CODE.rows * cell;
  const x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = `600 ${cell * 0.78}px ui-monospace, Menlo, Consolas, monospace`;

  const source = trayFrag.split("\n").map((l) => l.replace(/\/\/.*/, "").trim()).filter((l) => l.length > 14);
  const clones = [...projects, ...hackathons].map((p) => p.github).filter(Boolean).map((u) => `$ git clone ${u}`);
  const tech = [...new Set([...projects, ...hackathons].flatMap((p) => p.tech).filter((t): t is string => !isTodo(t)))];
  const lines = ["$ npm install && npm run dev", ...clones, `import { ${tech.slice(0, 8).join(", ")} }`, "$ npm run build && npm start", `from skills import ${tech.slice(8, 16).join(", ")}`];
  for (let i = 0; i < CODE.cols; i++) {
    // Mostly code, then commands, with a thread of plain binary between.
    const text = i % 6 === 5
      ? Array.from({ length: CODE.rows }, (_, k) => ((i * 2654435761 + k * 40503 * (i + 3)) >>> 7) & 1).join("")
      : i % 3 === 0 ? lines[(i / 3) % lines.length] : source[(i * 5) % source.length];
    for (let r = 0; r < CODE.rows; r++) x.fillText(text[r % (text.length + 3)] ?? " ", (i + 0.5) * cell, (r + 0.5) * cell);
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  return t;
}
