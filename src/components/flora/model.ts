import { BufferGeometry, Float32BufferAttribute } from "three";
import { rng } from "@/lib/photogram";

/**
 * Flowers modelled the way they grow. Every petal is a real curved surface with
 * thickness of form: a midrib that bends as the bud opens, a cross-section that
 * cups, and an edge that ruffles. Each flower is built four times, from bud to
 * full bloom, and the shader moves between the four.
 */
export const STAGES = 4;
/** What a surface is made of. The shader gives each its own colour, veins, spots and sheen. */
export const SKIN = { stem: 0, stargazer: 1, hibiscus: 2, calla: 3, lotus: 4, flame: 5, tongue: 6, beak: 7, orchid: 8, lip: 9, pollen: 10, silk: 11, leaf: 12, spadix: 13 } as const;
export const SPECIES = ["stargazer", "hibiscus", "calla", "lotus", "paradise", "orchid"] as const;
export type Species = (typeof SPECIES)[number];

type V = [number, number, number];
const { sin, cos, PI, min, max, hypot } = Math;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const unit = (v: V): V => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Collects surfaces. The same calls are made for every stage, so the points always match up. */
class Shape {
  at: number[] = []; normal: number[] = []; uv: number[] = []; skin: number[] = []; index: number[] = [];

  sheet(nu: number, nv: number, skin: number, tone: number, shade: (u: number, v: number) => number, f: (u: number, v: number) => V) {
    const base = this.at.length / 3, p: V[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(f((i / nu) * 2 - 1, j / nv));
    const get = (i: number, j: number) => p[max(0, min(nv, j)) * (nu + 1) + max(0, min(nu, i))];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = get(i - 1, j), b = get(i + 1, j), c = get(i, j - 1), d = get(i, j + 1);
      let n = cross([d[0] - c[0], d[1] - c[1], d[2] - c[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      if (hypot(...n) < 1e-9) n = [0, 1, 0];
      this.at.push(...get(i, j));
      this.normal.push(...unit(n));
      const u = (i / nu) * 2 - 1, v = j / nv;
      this.uv.push(u, v);
      this.skin.push(skin, tone, shade(u, v));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const q = base + j * (nu + 1) + i;
      this.index.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1);
    }
  }

  /** A round strand along a path. */
  tube(path: (t: number) => V, thick: (t: number) => number, skin: number, tone: number, nv = 12, nu = 6, shade = (v: number) => mix(0.55, 1, v)) {
    this.sheet(nu, nv, skin, tone, (_, v) => shade(v), (u, v) => {
      const p = path(v), a = path(max(0, v - 0.02)), b = path(min(1, v + 0.02));
      const t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const s = unit(cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), o = cross(s, t), r = thick(v), g = u * PI;
      return [p[0] + (s[0] * cos(g) + o[0] * sin(g)) * r, p[1] + (s[1] * cos(g) + o[1] * sin(g)) * r, p[2] + (s[2] * cos(g) + o[2] * sin(g)) * r];
    });
  }

  /** A small ellipsoid, for anthers and stigmas. */
  bead(c: V, r: V, skin: number, tone: number, turn = 0, n = 6) {
    this.sheet(n, max(4, n - 1), skin, tone, () => 1, (u, v) => {
      const a = u * PI, b = v * PI, x = sin(b) * cos(a) * r[0], y = -cos(b) * r[1], z = sin(b) * sin(a) * r[2];
      return [c[0] + x * cos(turn) + z * sin(turn), c[1] + y, c[2] - x * sin(turn) + z * cos(turn)];
    });
  }
}

type Petal = {
  /** Direction round the flower, where it starts, and how long and wide it is. */
  phi: number; from?: [number, number]; long: number; wide: (v: number) => number;
  /** Lean from the axis along the petal: 0 is straight up, PI / 2 flat, more curls back. */
  lean: (v: number) => number; cup: (v: number) => number; ruffle?: (u: number, v: number) => number; twist?: (v: number) => number;
  skin: number; tone?: number; nu?: number; nv?: number; throat?: number;
};

function petal(s: Shape, p: Petal, quality: number) {
  // Seen from far away, a few corners are enough.
  const few = quality < 0.2, nu = max(few || p.nu === 2 ? 2 : 4, Math.round((p.nu ?? 14) * quality)), nv = max(few || (p.nv ?? 9) < 5 ? 3 : 5, Math.round((p.nv ?? 26) * quality)), STEPS = 40;
  const [r0, y0] = p.from ?? [0.02, 0], rib: number[][] = [[r0, y0]];
  for (let i = 0; i < STEPS; i++) {
    const a = p.lean((i + 0.5) / STEPS), [r, y] = rib[i];
    rib.push([r + (sin(a) * p.long) / STEPS, y + (cos(a) * p.long) / STEPS]);
  }
  const c = cos(p.phi), d = sin(p.phi), throat = p.throat ?? 0.35;
  s.sheet(nu, nv, p.skin, p.tone ?? 0, (_, v) => mix(1 - throat * 1.6, 1, smooth(0, 0.5, v)), (u, v) => {
    const k = v * STEPS, i = min(STEPS - 1, Math.floor(k)), f = k - i;
    const r = mix(rib[i][0], rib[i + 1][0], f), y = mix(rib[i][1], rib[i + 1][1], f);
    const a = p.lean(v), w = p.wide(v), cup = p.cup(v) || 1e-4, tw = p.twist?.(v) ?? 0;
    // Across the petal it follows part of a circle that opens towards the middle of the flower.
    let side = (sin(u * cup) / cup) * w, lift = ((1 - cos(u * cup)) / cup) * w + (p.ruffle?.(u, v) ?? 0);
    [side, lift] = [side * cos(tw) - lift * sin(tw), side * sin(tw) + lift * cos(tw)];
    const nr = -cos(a), ny = sin(a), R = r + nr * lift;
    return [R * c - side * d, y + ny * lift, R * d + side * c];
  });
}

const blade = (peak: number, sharp = 1) => (v: number) => {
  // Zero at both ends, widest at `peak`.
  const k = v < peak ? sin((v / peak) * PI * 0.5) : cos(((v - peak) / (1 - peak)) * PI * 0.5);
  return max(0, k) ** (v < peak ? 0.75 : sharp);
};

const build: Record<Species, (s: Shape, open: number, q: number) => void> = {
  // Oriental lily: six swept-back tepals, freckled, with long stamens carrying rust-coloured pollen.
  stargazer(s, o, q) {
    const r = rng(41);
    for (let i = 0; i < 6; i++) {
      const outer = i % 2, w = blade(0.46, 0.85), k = r(), late = max(0, min(1, o * 1.12 - outer * 0.0 - k * 0.08));
      petal(s, {
        phi: (i / 6) * PI * 2 + (k - 0.5) * 0.1, from: [0.035, outer ? 0 : 0.012], long: (outer ? 1.02 : 0.98) * mix(0.86, 1, o),
        wide: (v) => (0.03 * (1 - v) + (outer ? 0.165 : 0.225) * w(v)) * mix(0.62, 1, o),
        lean: (v) => mix(0.16 - v * 0.24, 0.42 + v * 0.95 + smooth(0.45, 1, v) * (1.35 + k * 0.35), late),
        cup: (v) => mix(1.35, 0.42 - v * 0.55, late),
        ruffle: (u, v) => o * (sin(v * 21 + k * 9 + u * 1.5) * 0.020 * u * u * w(v) - 0.030 * (1 - Math.abs(u)) ** 5 * (1 - v * 0.6)),
        twist: (v) => (k - 0.5) * 0.5 * v * o, skin: SKIN.stargazer, tone: k, nu: 16, nv: 34,
      }, q);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2 + 0.52, lean = mix(0.05, 0.40, o) + r() * 0.05, long = 0.70 * mix(0.7, 1, o), k = r();
      const end = (t: number): V => { const e = lean * (0.55 + t * 0.7); return [cos(a) * sin(e) * long * t, 0.02 + cos(e) * long * t, sin(a) * sin(e) * long * t]; };
      s.tube(end, () => 0.0085, SKIN.silk, 0.32, 9, 5);
      const e = end(1);
      s.bead(e, [0.017, 0.017, 0.072], SKIN.pollen, 0.1 + k * 0.1, a + PI / 2 + k, 7);
    }
    s.tube((t) => [0.02 * sin(t * 3) + t * t * 0.09 * o, 0.02 + t * 0.80 * mix(0.75, 1, o), t * t * 0.06], (t) => 0.014 + 0.005 * t, SKIN.silk, 0.42, 9, 6);
    for (let i = 0; i < 3; i++) s.bead([0.09 * o + cos(i * 2.1) * 0.016, 0.82 * mix(0.75, 1, o) + 0.015, 0.06 + sin(i * 2.1) * 0.016], [0.021, 0.016, 0.021], SKIN.silk, 0.72, 0, 6);
  },

  // Hibiscus: five broad crinkled petals that overlap like a pinwheel, and a long column of stamens.
  hibiscus(s, o, q) {
    const r = rng(77);
    for (let i = 0; i < 5; i++) {
      const k = r();
      const w = (v: number) => (0.05 + 0.95 * smooth(0, 0.62, v)) * Math.sqrt(max(0, 1 - max(0, (v - 0.62) / 0.38) ** 2.6));
      petal(s, {
        phi: (i / 5) * PI * 2 + (k - 0.5) * 0.08, from: [0.045, 0.02], long: 0.90 * mix(0.82, 1, o),
        wide: (v) => 0.47 * w(v) * mix(0.55, 1, o),
        lean: (v) => mix(0.10 - v * 0.12, 0.62 + v * 0.98 + smooth(0.5, 1, v) * (0.50 + k * 0.40), o),
        cup: (v) => mix(1.9, 0.26 - v * 0.62, smooth(0, 1, o)),
        // Crinkles run along the petal and grow towards the rim, where they turn into a frill.
        ruffle: (u, v) => {
          const e = v * v * o;
          return e * (sin(u * 11 + k * 7 + v * 2) * 0.014 + sin(u * 23 + k * 5) * 0.005 * v) + smooth(0.6, 1, v) * o * sin(u * 8 + k * 20 + v * 5) * 0.042 + (u * 0.075) * o * v;
        },
        twist: () => mix(0.9, 0.12, o), skin: SKIN.hibiscus, tone: k, nu: 30, nv: 34, throat: 0.45,
      }, q);
    }
    // Sepals.
    for (let i = 0; i < 5; i++) petal(s, { phi: (i / 5) * PI * 2 + 0.6, from: [0.05, -0.05], long: 0.27, wide: (v) => 0.075 * blade(0.3)(v), lean: (v) => mix(0.12, 0.75 - v * 0.2, o), cup: () => 0.8, skin: SKIN.stem, tone: 0.3, nu: 5, nv: 7 }, q);
    const grow = mix(0.35, 1, o), tip = (t: number): V => [t * t * 0.15, 0.02 + t * 0.92 * grow, t * t * 0.09];
    s.tube(tip, (t) => 0.024 - 0.010 * t, SKIN.silk, 0.86, 16, 8);
    const n = Math.round(54 * q + 8);
    for (let i = 0; i < n; i++) {
      const t = 0.42 + 0.50 * (i / n), a = i * 2.4, [x, y, z] = tip(t), l = (0.045 + r() * 0.035) * smooth(0.3, 1, o) + 0.012, up = 0.25 + r() * 0.35;
      const e: V = [x + cos(a) * l, y + l * up, z + sin(a) * l];
      s.tube((v) => [mix(x, e[0], v), mix(y, e[1], v), mix(z, e[2], v)], () => 0.0032, SKIN.silk, 0.9, 1, 3);
      s.bead(e, [0.0135, 0.011, 0.0135], SKIN.pollen, 0.86, a, 5);
    }
    for (let i = 0; i < 5; i++) {
      const [x, y, z] = tip(1), a = i * 1.257, l = 0.052 * smooth(0.2, 1, o) + 0.01, e: V = [x + cos(a) * l, y + 0.052, z + sin(a) * l];
      s.tube((v) => [mix(x, e[0], v), mix(y, e[1], v), mix(z, e[2], v)], () => 0.0042, SKIN.silk, 0.80, 2, 4);
      s.bead(e, [0.016, 0.014, 0.016], SKIN.silk, 0.98, a, 6);
    }
  },

  // Calla: one leaf-like spathe, rolled into a funnel, with its lip turned over.
  calla(s, o, q) {
    const nu = Math.round(52 * q), nv = Math.round(40 * q);
    s.sheet(nu, nv, SKIN.calla, 0.5, (_, v) => mix(0.35, 1, smooth(0, 0.7, v)), (u, v) => {
      // u runs round the funnel, and the two edges overlap at the front.
      const roll = mix(1.62, 1.10, smooth(0.25, 1, v) * o), a = u * PI * roll + PI * 0.5;
      const back = Math.abs(u) < 1 ? cos(u * PI * 0.5) : 0;
      const tall = mix(0.94, 1.02, o) + back * 0.40 * mix(0.75, 1, o) - Math.abs(u) ** 3 * 0.16;
      const flare = smooth(0.42, 1, v) ** 1.5 * o, spiral = 1 - 0.18 * u * (1 - v * 0.4);
      const rad = (0.045 + 0.115 * smooth(0, 0.7, v) + flare * (0.30 + back * 0.10)) * spiral;
      const curl = smooth(0.80, 1, v) * o * (0.17 + 0.05 * sin(u * 7));
      const tip = back ** 5 * smooth(0.7, 1, v);
      return [cos(a) * rad, v * tall * 0.92 - curl + tip * 0.10, sin(a) * rad - back * flare * 0.02 + tip * -0.02];
    });
    s.tube((t) => [0.008 * sin(t * 4), 0.10 + t * 0.62, 0.0], (t) => 0.034 * (1 - t * 0.35) * Math.sqrt(max(0.02, 1 - t ** 8)), SKIN.spadix, 0.5, Math.round(26 * q), Math.round(12 * q), () => 0.9);
  },

  // Sacred lotus: rings of spoon-shaped petals round a flat seed head and a fringe of gold.
  lotus(s, o, q) {
    const r = rng(19), rings = [[5, 0.62, 0.20, 0.30], [7, 0.74, 0.235, 0.66], [8, 0.82, 0.25, 0.98], [8, 0.80, 0.235, 1.24]];
    rings.forEach(([n, long, wide, lean], ring) => {
      for (let i = 0; i < n; i++) {
        const k = r(), w = blade(0.56, 0.62), late = max(0, min(1, o * 1.6 - (3 - ring) * 0.18));
        petal(s, {
          phi: ((i + ring * 0.5) / n) * PI * 2 + (k - 0.5) * 0.12, from: [0.07 + ring * 0.012, 0.02 - ring * 0.012], long: long * (0.94 + k * 0.1),
          wide: (v) => 0.028 * (1 - v) + wide * w(v),
          lean: (v) => mix(0.44 - v * 0.80, lean + 0.30 - v * (0.62 - ring * 0.07) + (k - 0.5) * 0.12, late),
          cup: (v) => mix(1.25, 0.92 - v * 0.30, late),
          ruffle: (u, v) => sin(v * 9 + k * 9) * 0.006 * u * u, twist: (v) => (k - 0.5) * 0.24 * v, skin: SKIN.lotus, tone: k, nu: 11, nv: 20, throat: 0.3,
        }, q);
      }
    });
    s.sheet(Math.round(18 * q) + 6, 6, SKIN.spadix, 0.15, () => 0.9, (u, v) => {
      const a = u * PI, R = v < 0.6 ? 0.055 + (v / 0.6) * 0.055 : 0.11 * (1 - (v - 0.6) / 0.4);
      return [cos(a) * R, 0.03 + min(1, v / 0.6) * 0.12, sin(a) * R];
    });
    const n = Math.round(70 * q);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + r() * 0.3, e = mix(0.15, 0.55 + r() * 0.45, o), l = 0.15 + r() * 0.05;
      const f = (t: number): V => [cos(a) * (0.085 + sin(e * (0.4 + t)) * l * t), 0.03 + cos(e * (0.4 + t)) * l * t, sin(a) * (0.085 + sin(e * (0.4 + t)) * l * t)];
      s.tube(f, (t) => (t > 0.55 ? 0.0072 : 0.0034), SKIN.pollen, 0.80, 4, 4);
    }
  },

  // Bird of paradise: a pointed beak lying across the stem, with flames and a blue tongue standing out of it.
  paradise(s, o, q) {
    petal(s, {
      phi: 0, from: [-0.16, 0.0], long: 1.18, wide: (v) => 0.115 * (1 - v) ** 0.62 * smooth(-0.12, 0.14, v) + 0.002,
      lean: (v) => 1.22 + v * 0.30, cup: () => 2.05, skin: SKIN.beak, tone: 0.5, nu: 14, nv: 30, throat: 0.1,
    }, q);
    const r = rng(5);
    for (let i = 0; i < 6; i++) {
      const k = r(), late = smooth(i * 0.09, 0.62 + i * 0.075, o), w = blade(0.42, 1.15);
      petal(s, {
        phi: (i % 2 ? 0.20 : -0.22) + (k - 0.5) * 0.35 + (i > 3 ? PI * (i % 2 ? 0.93 : 1.08) : 0), from: [0.02 + (i > 3 ? 0.0 : 0.06 * i), 0.03 - (i > 3 ? 0 : 0.012 * i)], long: (0.70 + k * 0.17) * mix(0.12, 1, late),
        wide: (v) => 0.082 * w(v) * mix(0.3, 1, late) + 0.004, lean: (v) => (i > 3 ? 0.26 : 0.18 + i * 0.17) + v * (0.10 + k * 0.28), cup: (v) => mix(1.7, 0.95, v),
        ruffle: (u, v) => sin(v * 8 + k * 9) * 0.005 * u, twist: (v) => (k - 0.5) * 0.7 * v, skin: SKIN.flame, tone: k, nu: 9, nv: 24, throat: 0.25,
      }, q);
    }
    for (let i = 0; i < 2; i++) {
      const late = smooth(0.35 + i * 0.15, 0.95, o);
      petal(s, {
        phi: i ? 0.10 : -0.10, from: [0.08 + i * 0.12, 0.02], long: 0.60 * mix(0.1, 1, late), wide: (v) => (0.016 + 0.040 * exp2(-(((v - 0.62) / 0.13) ** 2))) * (1 - v ** 6) * mix(0.5, 1, late),
        lean: (v) => 0.72 + i * 0.12 + v * 0.22, cup: () => 1.5, skin: SKIN.tongue, tone: i * 0.4, nu: 8, nv: 26, throat: 0.15,
      }, q);
    }
  },

  // Moth orchid: three sepals, two wide wings, and a small coloured lip.
  orchid(s, o, q) {
    const parts: [number, number, number, number, number][] = [[PI / 2, 0.50, 0.185, 0.40, 0], [PI / 2 + 2.12, 0.50, 0.175, 0.42, 0], [PI / 2 - 2.12, 0.50, 0.175, 0.42, 0], [0.16, 0.56, 0.345, 0.55, 1], [PI - 0.16, 0.56, 0.345, 0.55, 1]];
    parts.forEach(([phi, long, wide, peak, wing], i) => {
      const w = (v: number) => (wing ? (0.06 + 0.94 * smooth(0, peak, v)) * Math.sqrt(max(0, 1 - max(0, (v - peak) / (1 - peak)) ** 2.3)) : blade(peak, 0.6)(v));
      petal(s, {
        phi, from: [0.03, wing ? 0.02 : 0], long, wide: (v) => 0.02 + wide * w(v) * (v > 0.995 ? 0.2 : 1), lean: (v) => mix(0.15 - v * 0.28, 1.36 + v * 0.22 - (wing ? 0.12 : 0), o),
        cup: (v) => mix(1.5, wing ? 0.36 - v * 0.62 : 0.30, o), ruffle: (u, v) => o * (sin(u * 5 + i * 2 + v * 4) * 0.012 * v - 0.012 * (1 - Math.abs(u)) ** 6), skin: SKIN.orchid, tone: i / 5, nu: wing ? 20 : 12, nv: 20, throat: 0.25,
      }, q);
    });
    // The lip: two side lobes that stand up, a pointed middle, and the column above it.
    for (const side of [-1, 1]) petal(s, { phi: -PI / 2 + side * 0.95, from: [0.03, 0.03], long: 0.17, wide: (v) => 0.07 * blade(0.6, 0.6)(v) + 0.008, lean: (v) => mix(0.1, 0.45 - v * 0.75, o), cup: () => 0.9, skin: SKIN.lip, tone: 0.2, nu: 8, nv: 10 }, q);
    petal(s, { phi: -PI / 2, from: [0.03, 0.02], long: 0.27, wide: (v) => 0.085 * blade(0.52, 0.8)(v) + 0.012, lean: (v) => mix(0.15, 0.98 + v * 0.9, o), cup: (v) => 0.9 - v * 0.5, skin: SKIN.lip, tone: 0.8, nu: 10, nv: 14 }, q);
    s.tube((t) => [0, 0.02 + t * 0.12, -0.02 * t], (t) => 0.028 + 0.012 * sin(t * PI), SKIN.silk, 0.60, 7, 9);
    s.bead([0, 0.15, -0.02], [0.030, 0.022, 0.030], SKIN.silk, 0.60, 0, 8);
  },
};
function exp2(v: number) { return 2 ** (v * 1.44); }

/** A flower on its own axis, opening upwards. With `open` given, a plain geometry at that moment; without, all four stages. */
export function bloom(species: Species, quality = 1, open?: number) {
  const stages = Array.from({ length: open === undefined ? STAGES : 1 }, (_, i) => {
    const s = new Shape();
    build[species](s, open ?? i / (STAGES - 1), quality);
    return s;
  });
  const g = new BufferGeometry(), [first] = stages;
  g.setIndex(first.index);
  g.setAttribute("aUv", new Float32BufferAttribute(first.uv, 2));
  if (open === undefined) {
    g.setAttribute("position", new Float32BufferAttribute(stages[0].at, 3));
    stages.forEach((s, i) => {
      g.setAttribute(`aAt${i}`, new Float32BufferAttribute(s.at, 3));
      g.setAttribute(`aN${i}`, new Float32BufferAttribute(s.normal, 3));
    });
  } else {
    g.setAttribute("position", new Float32BufferAttribute(first.at, 3));
    g.setAttribute("normal", new Float32BufferAttribute(first.normal, 3));
  }
  g.setAttribute("aSkin", new Float32BufferAttribute(first.skin, 3));
  return g;
}

/** Leaves on a stem: where along it, which way, how long, how wide, how far they arch. */
export type Leaf = { at: number; phi: number; long: number; wide: number; arch: number; rise: number };

/**
 * A stem with its leaves. The stem itself is only a parameter along its length;
 * the shader bends it, and each leaf remembers where it is attached.
 */
export function stalk(leaves: Leaf[], thick: number, seed: number) {
  const s = new Shape(), hold: number[] = [], r = rng(seed);
  const NV = 40, NU = 9;
  s.sheet(NU, NV, SKIN.stem, 0.5, (_, v) => mix(0.6, 1, v), (u, v) => {
    // x and z are the offset from the middle of the stem, y is the place along it.
    const a = u * PI, w = thick * mix(1.15, 0.72, v) * (1 + 0.06 * sin(a * 3 + v * 9));
    return [cos(a) * w, v, sin(a) * w];
  });
  for (let i = 0; i < s.at.length / 3; i++) hold.push(-1, 0);
  leaves.forEach((l) => {
    const before = s.at.length / 3, w = blade(0.34, 0.95), k = r();
    petal(s, {
      phi: l.phi, from: [thick * 0.6, 0], long: l.long, wide: (v) => l.wide * w(v) + 0.012 * (1 - v), lean: (v) => l.rise + v * l.arch + v * v * l.arch * 0.5,
      cup: (v) => 0.95 - v * 0.65, ruffle: (u, v) => sin(v * 13 + k * 9) * 0.012 * u * u * l.wide * 6 - 0.028 * (1 - Math.abs(u)) ** 7 * l.wide * 5, twist: (v) => (k - 0.5) * 0.9 * v,
      skin: SKIN.leaf, tone: k, nu: 14, nv: 30, throat: 0.3,
    }, 1);
    for (let i = before; i < s.at.length / 3; i++) hold.push(l.at, k);
  });
  const g = new BufferGeometry();
  g.setIndex(s.index);
  g.setAttribute("position", new Float32BufferAttribute(s.at, 3));
  g.setAttribute("normal", new Float32BufferAttribute(s.normal, 3));
  g.setAttribute("aUv", new Float32BufferAttribute(s.uv, 2));
  g.setAttribute("aSkin", new Float32BufferAttribute(s.skin, 3));
  g.setAttribute("aHold", new Float32BufferAttribute(hold, 2));
  return g;
}

const plain = (s: Shape) => {
  const g = new BufferGeometry();
  g.setIndex(s.index);
  g.setAttribute("position", new Float32BufferAttribute(s.at, 3));
  g.setAttribute("normal", new Float32BufferAttribute(s.normal, 3));
  g.setAttribute("aUv", new Float32BufferAttribute(s.uv, 2));
  g.setAttribute("aSkin", new Float32BufferAttribute(s.skin, 3));
  return g;
};

/** Greenery for the river banks. Fronds are cut into leaflets by the shader. */
export const FROND = 14, BARK = 15, PAD = 16;
/** `far` gives the same plant with a fraction of the triangles, for the distance. */
export function greenery(kind: "palm" | "bush" | "reeds" | "pad", seed = 1, far = false) {
  const s = new Shape(), r = rng(seed), nu = far ? 2 : 4;
  if (kind === "palm") {
    const tall = 6.2, lean = 1.5, top = (t: number): V => [lean * t * t, tall * t, 0.25 * sin(t * 3)];
    s.tube(top, (t) => 0.20 - 0.08 * t + 0.10 * exp2(-t * 14), BARK, 0.5, far ? 5 : 12, far ? 4 : 8, () => 1);
    const [x, y, z] = top(1), before = s.at.length;
    for (let i = 0; i < 15; i++) {
      const k = r();
      petal(s, { phi: i * 2.4 + k * 0.4, from: [0.05, 0], long: 2.7 + k * 0.7, wide: (v) => 0.46 * sin(min(1, v * 1.25 + 0.08) * PI * 0.5) * (1 - v ** 5), lean: (v) => 0.35 + (i % 3) * 0.32 + v * (1.35 + k * 0.4), cup: (v) => -0.9 - v * 0.7, skin: FROND, tone: k, nu, nv: far ? 5 : 10, throat: 0.3 }, 1);
    }
    for (let i = before; i < s.at.length; i += 3) { s.at[i] += x; s.at[i + 1] += y; s.at[i + 2] += z; }
  } else if (kind === "bush") {
    for (let i = 0; i < 17; i++) {
      const k = r(), fern = i % 3 === 0;
      petal(s, {
        phi: i * 2.4 + k, from: [0.05 + k * 0.25, -0.08], long: fern ? 1.35 + k * 0.4 : 0.85 + k * 0.7, wide: (v) => (fern ? 0.24 : 0.17 + k * 0.09) * blade(fern ? 0.25 : 0.42)(v),
        lean: (v) => 0.12 + (i % 4) * 0.20 + v * (0.7 + k * 0.7), cup: (v) => (fern ? -0.4 : 0.9 - v * 0.8), twist: (v) => (k - 0.5) * v, skin: fern ? FROND : SKIN.leaf, tone: k, nu, nv: far ? 3 : 7, throat: 0.45,
      }, 1);
    }
  } else if (kind === "reeds") {
    for (let i = 0; i < 15; i++) {
      const k = r();
      petal(s, { phi: i * 2.4, from: [0.04 + k * 0.34, -0.3], long: 1.0 + k * 0.9, wide: (v) => 0.022 * (1 - v * v) + 0.002, lean: (v) => 0.03 + k * 0.16 + v * v * (0.3 + k * 0.9), cup: () => 0.7, skin: SKIN.leaf, tone: k, nu: 2, nv: far ? 3 : 6, throat: 0.4 }, 1);
    }
  } else {
    s.sheet(far ? 14 : 26, far ? 2 : 4, PAD, r(), () => 1, (u, v) => {
      const a = u * (PI - 0.13), R = v * (0.60 + 0.025 * sin(a * 5));
      return [cos(a) * R, 0.012 + v ** 6 * 0.055 * (1 + 0.6 * sin(a * 3 + 1)), sin(a) * R];
    });
  }
  return plain(s);
}
