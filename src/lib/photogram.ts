/**
 * Photograms: pictures made without a camera by laying objects on the paper
 * and switching the light on. Drawn here from a seed, so every project has its
 * own picture until it gets a real one.
 */
export function rng(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;

const objects: ((c: Ctx, r: number, rand: () => number) => void)[] = [
  // gear
  (c, r, rand) => {
    const teeth = 10 + Math.floor(rand() * 14);
    c.beginPath();
    for (let i = 0; i < teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2;
      const k = i % 4 < 2 ? r : r * 0.84;
      c.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    }
    c.closePath();
    c.moveTo(r * 0.3, 0);
    c.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const x = Math.cos(a) * r * 0.57, y = Math.sin(a) * r * 0.57;
      c.moveTo(x + r * 0.13, y);
      c.arc(x, y, r * 0.13, 0, Math.PI * 2);
    }
    c.fill("evenodd");
  },
  // glass disc
  (c, r) => {
    const g = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    g.addColorStop(0, "rgba(255,255,255,.12)");
    g.addColorStop(0.8, "rgba(255,255,255,.38)");
    g.addColorStop(0.93, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,.25)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
  },
  // fern
  (c, r, rand) => {
    const bend = (rand() - 0.5) * 0.9;
    c.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      const t = i / 26;
      const x = Math.sin(t * bend * 3) * r * 0.35, y = r - t * r * 2;
      const len = r * 0.75 * Math.sin(Math.PI * (0.12 + t * 0.88)) + 2;
      for (const side of [-1, 1]) {
        c.lineWidth = Math.max(1, r * 0.055 * (1 - t * 0.7));
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + side * len * 0.6, y - len * 0.1, x + side * len, y - len * 0.55);
        c.stroke();
      }
    }
  },
  // wire coil
  (c, r) => {
    c.lineWidth = r * 0.035;
    c.beginPath();
    for (let i = 0; i <= 420; i++) {
      const a = (i / 420) * Math.PI * 2;
      const k = r * (0.72 + 0.26 * Math.sin(a * 13));
      c.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    }
    c.closePath();
    c.stroke();
  },
  // comb
  (c, r) => {
    c.fillRect(-r, -r * 0.5, r * 2, r * 0.24);
    for (let i = 0; i < 24; i++) c.fillRect(-r + (i * r * 2) / 24, -r * 0.3, r * 0.045, r * 0.85);
  },
];

export function drawPhotogram(ctx: Ctx, w: number, h: number, seed: number) {
  const rand = rng(seed + 11);
  const bg = ctx.createRadialGradient(w * rand(), h * rand(), 0, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  bg.addColorStop(0, "#3c3c3c");
  bg.addColorStop(1, "#0b0b0b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const first = Math.floor(rand() * objects.length);
  const count = 4;
  for (let n = 0; n < count; n++) {
    const draw = objects[(first + n) % objects.length];
    const r = Math.min(w, h) * (n === 0 ? 0.42 : 0.16 + rand() * 0.24);
    const x = w * (n === 0 ? 0.36 + rand() * 0.28 : 0.1 + rand() * 0.8);
    const y = h * (n === 0 ? 0.5 : 0.15 + rand() * 0.7);
    const angle = rand() * Math.PI * 2;
    const drift = (rand() - 0.5) * r * 0.5;
    // The object was nudged between flashes, so it leaves three shadows.
    for (let pass = 0; pass < 3; pass++) {
      ctx.save();
      ctx.globalAlpha = [0.16, 0.26, 0.82][pass];
      ctx.filter = `blur(${[r * 0.05, r * 0.02, 0.6][pass]}px)`;
      ctx.fillStyle = ctx.strokeStyle = "#fff";
      ctx.translate(x + drift * (2 - pass), y + drift * 0.6 * (2 - pass));
      ctx.rotate(angle + (2 - pass) * 0.09);
      draw(ctx, r, rng(seed * 31 + n));
      ctx.restore();
    }
  }
}
