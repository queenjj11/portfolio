import {
  BufferAttribute, BufferGeometry, CylinderGeometry, DataTexture, DoubleSide, Euler, FloatType, IcosahedronGeometry, InstancedBufferAttribute,
  InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, NearestFilter, PerspectiveCamera, PlaneGeometry, Points, Quaternion, RGBAFormat, Scene as ThreeScene,
  ShaderMaterial, TorusGeometry, Vector2, Vector3, Vector4, WebGLRenderer, type IUniform,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { bloom, greenery, type Species } from "@/components/flora/model";
import { createLens } from "@/components/real/lens";
import { loadSkies, skyFrag, skyVert } from "@/components/real/sky";
import { createWater } from "@/components/real/water";
import { boatGeometry, boatMaterial, pageTexture } from "@/components/sea/boat";
import type { Scene } from "@/components/ui/Stage";
import { breathe, damp } from "@/lib/motion";
import { rng } from "@/lib/photogram";
import { room } from "@/lib/room";
import { FOLDS, newGame, pilot, placeOf, sliceAt, step, takeOver, type Event, type Game } from "./rules";
import { landFrag, landVert, NEAR, plantFrag, plantVert, riverFrag, riverVert, SAMPLES, splashFrag, splashVert, thingFrag, thingVert } from "./shaders";

export type Phase = "title" | "playing" | "paused" | "over";
export type River = Scene & {
  game(): Game;
  phase: Phase;
  /** Called for everything that happens while someone is playing. */
  tell: (events: Event[], game: Game) => void;
  /** Hands over the boat. From the title the river simply goes on. */
  play(): void;
};

const WATER = 0.6, LAND = 0.8, BEHIND = 9;
const FLOWERS: Species[] = ["stargazer", "hibiscus", "orchid", "calla", "hibiscus"];
const VARY = [0, 1, 0, 0, 2];
const PETAL = [[0.95, 0.35, 0.5], [1, 0.42, 0.32], [0.95, 0.85, 0.92], [0.98, 0.96, 0.88], [1, 0.62, 0.12], [1, 0.72, 0.76]];

/** Pushes a round shape in and out, and works out how the light should fall on it again. */
function lump(g: BufferGeometry, seed: number, rough: number, flat = 1) {
  const r = rng(seed), waves = Array.from({ length: 9 }, (_, i) => {
    const f = 1.1 + i * 0.75;
    return [(r() - 0.5) * 2 * f, (r() - 0.5) * 2 * f, (r() - 0.5) * 2 * f, r() * 6.3, 1 / (1 + i * 0.8)];
  });
  const p = g.attributes.position as BufferAttribute, v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + waves.reduce((sum, [a, b, c, d, h]) => sum + (1 - Math.abs(Math.sin(v.x * a + v.y * b + v.z * c + d)) * 2) * h, 0) * rough;
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y * flat, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function logGeometry() {
  const g = new CylinderGeometry(0.29, 0.33, 2, 18, 26);
  g.rotateZ(Math.PI / 2);
  const p = g.attributes.position as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, y);
    // Swollen where branches once were.
    const k = 1 + 0.07 * Math.sin(a * 3 + x * 2) + 0.05 * Math.sin(a * 7 - x * 5) + 0.42 * Math.exp(-((x - 0.42) ** 2) * 160 - (a - 0.9) ** 2 * 9) + 0.36 * Math.exp(-((x + 0.35) ** 2) * 190 - (a + 0.5) ** 2 * 9);
    p.setXYZ(i, x, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** A crocodile as it is seen from a boat: eyes, nostrils, a ridged back and a tail. */
function crocGeometry() {
  const spine = [[-2.7, 0.015, 0.02], [-1.9, 0.10, 0.12], [-1.0, 0.27, 0.20], [-0.1, 0.45, 0.26], [0.6, 0.37, 0.22], [0.95, 0.25, 0.15], [1.22, 0.29, 0.17], [1.5, 0.19, 0.12], [1.85, 0.15, 0.10], [2.08, 0.12, 0.085], [2.14, 0.02, 0.02]];
  const NX = 90, NA = 26, g = new PlaneGeometry(1, 1, NA, NX), p = g.attributes.position as BufferAttribute;
  for (let j = 0; j <= NX; j++) for (let i = 0; i <= NA; i++) {
    const x = -2.7 + (j / NX) * 4.84, k = spine.findIndex((s) => s[0] >= x), b = spine[Math.max(1, k < 0 ? spine.length - 1 : k)], a = spine[Math.max(1, k < 0 ? spine.length - 1 : k) - 1];
    const f = Math.min(1, (x - a[0]) / (b[0] - a[0])), e = f * f * (3 - 2 * f), w = a[1] + (b[1] - a[1]) * e, h = a[2] + (b[2] - a[2]) * e;
    const t = (i / NA) * Math.PI * 2, z = Math.sin(t) * w;
    let y = -Math.cos(t) * h;
    if (y > 0) {
      const ridge = Math.max(0, 1 - Math.abs(x + 0.9) / 1.7), teeth = Math.abs(Math.sin(x * 11)) ** 0.7;
      y += ridge * teeth * 0.075 * Math.exp(-((Math.abs(z) - 0.13) ** 2) * 260);
      y += 0.115 * Math.exp(-((x - 1.33) ** 2) * 130 - (Math.abs(z) - 0.165) ** 2 * 190) + 0.055 * Math.exp(-((x - 2.0) ** 2) * 220 - (Math.abs(z) - 0.05) ** 2 * 500);
    }
    p.setXYZ(j * (NA + 1) + i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

export async function createRiver(canvas: HTMLCanvasElement): Promise<River> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  // Reading shader logs blocks the page for up to half a second.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const small = window.matchMedia("(pointer: coarse)").matches;
  const skies = await loadSkies(), water = createWater(renderer), page = pageTexture();
  const scene = new ThreeScene(), camera = new PerspectiveCamera(48, 1, 0.1, 900);

  const data = new Float32Array(SAMPLES * 3 * 4), river = new DataTexture(data, SAMPLES, 3, RGBAFormat, FloatType);
  river.minFilter = river.magFilter = NearestFilter;
  const things = Array.from({ length: 14 }, () => new Vector4());
  const shared: Record<string, IUniform> = {
    ...skies.uniforms, ...water.uniforms,
    uTime: { value: 0 }, uLight: { value: 0 }, uRes: { value: new Vector2(1, 1) }, uUnproject: { value: new Matrix4() }, uExposure: { value: 1 }, uTall: { value: 1 },
    uRiver: { value: river }, uS: { value: 0 }, uFirst: { value: 0 }, uL: { value: 0 }, uHeight: { value: 0 }, uThings: { value: things }, uKeel: { value: new Vector4() },
  };
  const lens = createLens(renderer, shared);
  const trash: { dispose(): void }[] = [skies, water, page, river, lens];
  const material = (vertexShader: string, fragmentShader: string, own: Record<string, IUniform> = {}, defines: Record<string, number> = {}) => {
    const m = new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...shared, ...own }, defines, side: DoubleSide });
    trash.push(m);
    return m;
  };
  const add = <T extends Mesh | Points>(m: T) => {
    m.frustumCulled = false;
    trash.push(m.geometry);
    scene.add(m);
    return m;
  };

  const sky = add(new Mesh(new PlaneGeometry(2, 2), material(skyVert, skyFrag)));
  (sky.material as ShaderMaterial).depthWrite = false;
  // Whatever hides the most is drawn first, and the sky only where nothing else is.
  sky.renderOrder = 4;

  // Water, banks and island are flat sheets. The shaders lay them along the river.
  const sheet = (cols: number, rows: number, at: (i: number, j: number) => [number, number, number]) => {
    const g = new PlaneGeometry(1, 1, cols, rows), p = g.attributes.position as BufferAttribute;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) p.setXYZ(j * (cols + 1) + i, ...at(i / cols, j));
    g.deleteAttribute("normal");
    g.deleteAttribute("uv");
    return g;
  };
  const waterRow = { value: 0 }, landRow = { value: 0 };
  const surface = add(new Mesh(sheet(40, 350, (u, j) => [u * 2 - 1, j * WATER - BEHIND, 0]), material(riverVert, riverFrag, { uRow: waterRow })));
  surface.renderOrder = 3;
  const landMaterial = material(landVert, landFrag, { uRow: landRow });
  for (const side of [-1, 1]) add(new Mesh(sheet(small ? 26 : 38, 262, (u, j) => [-1.5 + 46 * u ** 2.3 + u * 1.4, j * LAND - BEHIND, side]), landMaterial)).renderOrder = 2;
  add(new Mesh(sheet(18, 262, (u, j) => [u * 2 - 1, j * LAND - BEHIND, 0]), landMaterial)).renderOrder = 2;
  await breathe();

  /* ── Plants on the banks. Each has a numbered place; ones left behind move to the front. ── */
  type Place = (r: () => number) => [number, number];
  type Patch = { slots: InstancedBufferAttribute; mesh: InstancedBufferGeometry };
  const beds: { near: Patch; far: Patch; n: number; gap: number; last: number; salt: number; at: Place }[] = [];
  /** Beyond this many metres a plant is drawn with a fraction of its corners. */
  const FAR_OFF = small ? 20 : 30;
  const patch = (g: BufferGeometry, n: number, lift: number, vary: number): Patch => {
    const mesh = new InstancedBufferGeometry().copy(g as InstancedBufferGeometry), slots = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
    mesh.setAttribute("aSlot", slots);
    const defines: Record<string, number> = { BANK: 1 };
    if (vary >= 0) defines.FACING = 1;
    add(new Mesh(mesh, material(plantVert, plantFrag, { uVary: { value: Math.max(0, vary) }, uLift: { value: lift }, uGlow: { value: vary >= 0 ? 0.10 : 0 } }, defines))).renderOrder = 1;
    return { slots, mesh };
  };
  const bed = (g: [BufferGeometry, BufferGeometry], n: number, gap: number, at: Place, lift = 0, vary = -1, salt = beds.length) => {
    trash.push(...g);
    beds.push({ near: patch(g[0], Math.min(n, Math.ceil((FAR_OFF + 12) / gap) + 1), lift, vary), far: patch(g[1], n, lift, vary), n, gap, last: -1e9, salt, at });
  };
  const green = (...a: [Parameters<typeof greenery>[0], number]): [BufferGeometry, BufferGeometry] => [greenery(...a), greenery(...a, true)];
  const either = (r: () => number) => (r() < 0.5 ? -1 : 1), few = small ? 0.6 : 1;
  bed(green("palm", 3), Math.round(46 * few), 4.2 / few, (r) => [either(r), 1.6 + r() ** 1.6 * 15]);
  bed(green("palm", 9), Math.round(30 * few), 6.4 / few, (r) => [either(r), 1.0 + r() * 9]);
  bed(green("bush", 5), Math.round(170 * few), 1.0 / few, (r) => [either(r), 0.7 + r() ** 1.7 * 13]);
  bed(green("bush", 8), Math.round(56 * few), 2.6 / few, (r) => [0, (r() * 2 - 1) * 0.72]);
  bed(green("reeds", 2), Math.round(150 * few), 0.95 / few, (r) => [either(r), -0.55 + r() * 1.3]);
  await breathe();
  const wild = small ? 0.26 : 0.34;
  const heads = FLOWERS.map((kind) => bloom(kind, wild, 1)), lotus = bloom("lotus", small ? 0.35 : 0.5, 1);
  const distant = FLOWERS.map((kind) => bloom(kind, 0.13, 1));
  [...heads, ...distant].forEach((g) => g.scale(0.62, 0.62, 0.62));
  FLOWERS.forEach((_, i) => {
    // Every bloom grows out of leaves of its own.
    const n = Math.round(24 * few), gap = 6.4 / few, at: Place = (r) => [either(r), 0.4 + r() * 2.8];
    bed(green("bush", 5), n, gap, at, 0, -1, 40 + i);
    bed([heads[i].clone(), distant[i].clone()], n, gap, at, 0.72, VARY[i], 40 + i);
  });
  for (const [k, vary] of [[1, 2], [0, 0], [2, 0]]) {
    const at: Place = (r) => [0, (r() * 2 - 1) * 0.6];
    bed(green("bush", 5), 12, 11, at, 0, -1, 50 + k);
    bed([heads[k].clone(), distant[k].clone()], 12, 11, at, 0.72, vary, 50 + k);
  }
  bed(green("pad", 1), Math.round(70 * few), 2.4 / few, (r) => [either(r), -1.5 + r() * 0.9]);
  await breathe();

  /* ── Things the rules put in the water ── */
  const herd = (g: BufferGeometry, m: ShaderMaterial, n: number) => {
    const mesh = add(new InstancedMesh(g, m, n));
    const look = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute("aLook", look);
    mesh.count = 0;
    trash.push(mesh);
    return { mesh, look, n };
  };
  const solid = (MATTER: number) => material(thingVert, thingFrag, {}, { MATTER });
  const stone = solid(0), rocks = [4, 11].map((seed) => herd(lump(mergeVertices(new IcosahedronGeometry(1, 9).deleteAttribute("uv").deleteAttribute("normal")), seed, 0.075, 0.95), stone, 34));
  const arches = herd(lump(new TorusGeometry(1, 0.27, 22, 60, Math.PI), 6, 0.045), stone, 6);
  const logs = herd(logGeometry(), solid(1), 22), crocs = herd(crocGeometry(), solid(2), 10);
  const [picks, specks] = [[...heads, lotus], [...distant, bloom("lotus", 0.16, 1)]].map((set) => set.map((g, i) => herd(g, material(plantVert, plantFrag, { uVary: { value: VARY[i] ?? 0 }, uLift: { value: 0 }, uGlow: { value: 0.42 } }), 40)));
  const pads = herd(greenery("pad", 4), material(plantVert, plantFrag, { uVary: { value: 0 }, uLift: { value: 0 }, uGlow: { value: 0 } }), 90);

  const paper = boatMaterial(shared, page), boat = add(new Mesh(boatGeometry(), paper));
  boat.rotation.order = "YXZ";
  trash.push(paper);

  /* ── Spray and petals ── */
  const SPRAY = small ? 700 : 1500, drops = new BufferGeometry();
  for (const [name, size] of [["position", 3], ["aMove", 4], ["aKind", 4]] as const) drops.setAttribute(name, new BufferAttribute(new Float32Array(SPRAY * size).fill(-99), size));
  const spray = add(new Points(drops, material(splashVert, splashFrag)));
  Object.assign(spray.material, { transparent: true, depthWrite: false });
  spray.renderOrder = 5;
  let next = 0, clock = 0;
  /** x is across the world, y the absolute height, s the place on the river. */
  const throwUp = (n: number, x: number, y: number, s: number, power: number, colour = [1, 1, 1], mist = 0) => {
    const at = drops.attributes.position as BufferAttribute, move = drops.attributes.aMove as BufferAttribute, kind = drops.attributes.aKind as BufferAttribute;
    for (let i = 0; i < n; i++, next = (next + 1) % SPRAY) {
      const a = Math.random() * 6.283, out = Math.random() ** 0.6 * power;
      at.setXYZ(next, x + Math.cos(a) * 0.25 * power * 0.3, y + 0.05, s + Math.sin(a) * 0.2);
      move.setXYZW(next, Math.cos(a) * out * 0.75, mist ? out * 0.35 : (0.5 + Math.random()) * power, Math.sin(a) * out * 0.55 - 1.5, clock + Math.random() * 0.06);
      kind.setXYZW(next, colour[0], colour[1], colour[2], mist ? 1 + mist * (0.6 + Math.random()) : 0.012 + Math.random() ** 3 * 0.045);
    }
    at.needsUpdate = move.needsUpdate = kind.needsUpdate = true;
  };

  await Promise.all([renderer.compileAsync(scene, camera), lens.ready()]);

  const cell = (i: number, row: number) => (row * SAMPLES + i) * 4;
  let first = -1e9, passed = 0;
  /** Keeps the river's shape in step with the boat: old samples slide out, new ones are measured. */
  const survey = (g: Game, fresh: boolean) => {
    const to = Math.floor(g.s * 2) - NEAR * 4, by = fresh ? SAMPLES : Math.min(SAMPLES, to - first);
    if (by > 0) {
      if (by < SAMPLES) for (let row = 0; row < 3; row++) data.copyWithin(cell(0, row), cell(by, row), cell(SAMPLES, row));
      first = to;
      for (let i = SAMPLES - by; i < SAMPLES; i++) {
        const o = sliceAt(g, (first + i) / 2);
        data.set([o.c, o.w, o.l, o.gorge], cell(i, 0));
        data.set([o.io, o.iw, o.foam, 0], cell(i, 1));
        data.set([0, 0, 0, 0], cell(i, 2));
      }
      if (fresh) passed = first;
    }
    // The boat leaves its mark on the water it has crossed.
    for (let i = Math.max(passed + 1, first); i <= Math.floor(g.s * 2); i++) data.set([g.x, g.y < 0.12 ? 1 : 0, 0, 0], cell(i - first, 2));
    passed = Math.floor(g.s * 2);
    river.needsUpdate = true;
    shared.uFirst.value = first / 2;
  };

  const plantBeds = (s: number) => {
    for (const b of beds) {
      const start = Math.floor((s - 11) / b.gap);
      if (start === b.last) continue;
      b.last = start;
      let near = 0, far = 0;
      for (let k = start; k < start + b.n; k++) {
        const r = rng(k * 7919 + b.salt * 104729), [side, away] = b.at(r), at = (k + r()) * b.gap;
        if (at - s < FAR_OFF && near < b.near.slots.count) b.near.slots.setXYZW(near++, at, side, away, r());
        else b.far.slots.setXYZW(far++, at, side, away, r());
      }
      for (const [p, n] of [[b.near, near], [b.far, far]] as const) { p.mesh.instanceCount = n; p.slots.needsUpdate = true; }
    }
  };

  const m4 = new Matrix4(), pos = new Vector3(), quat = new Quaternion(), rot = new Euler(), scale = new Vector3();
  const set = (h: { mesh: InstancedMesh; look: InstancedBufferAttribute; n: number }, sx: number, sy: number, sz: number, seed = 0, a = 0, b = 0) => {
    if (h.mesh.count >= h.n) return;
    h.look.setXYZW(h.mesh.count, seed, a, b, 0);
    h.mesh.setMatrixAt(h.mesh.count++, m4.compose(pos, quat.setFromEuler(rot), scale.set(sx, sy, sz)));
  };
  const herds = [...rocks, arches, logs, crocs, ...picks, ...specks, pads];
  const crocAt = new Map<number, number>();

  /** Puts everything the rules know about where it is right now. */
  const arrange = (g: Game, t: number) => {
    herds.forEach((h) => { h.mesh.count = 0; });
    const near: [number, Vector4][] = [];
    for (const o of g.things) {
      const ahead = o.s - g.s;
      if (ahead < -BEHIND || ahead > 165) continue;
      const here = sliceAt(g, o.s), at = placeOf(g, o), x = here.c + at.x, y = here.l - shared.uL.value, k = o.seed;
      const mark = (r: number, kind = 1) => near.push([ahead < -4 ? 99 - ahead : ahead, new Vector4(x, ahead, r, kind)]);
      pos.set(x, y, -ahead);
      if (o.kind === "rock" || o.kind === "fall") {
        const falling = o.kind === "fall" && at.p < 1;
        pos.y += at.y - o.r * 0.08;
        rot.set(k * 6 + (falling ? at.p * 5 : 0), k * 11, k * 4 + (falling ? at.p * 3 : 0));
        // Rocks far off rise as they come into view, out of the haze.
        set(rocks[k < 0.5 ? 0 : 1], o.r * 1.12, o.r * (0.95 + k * 0.35), o.r * 1.05, k);
        if (!falling) mark(o.r);
      } else if (o.kind === "drift" || o.kind === "boom") {
        const boom = o.kind === "boom", roll = boom ? Math.sin(t * 0.8 + k * 9) * 0.12 : at.p * 5 + k * 6;
        pos.y += 0.06 + Math.sin(t * 1.7 + k * 9) * 0.035;
        rot.set(roll, boom ? (k - 0.5) * 0.10 : (1 - at.p) * (o.from < 0 ? -0.5 : 0.5) + (k - 0.5) * 0.24, Math.sin(t * 1.1 + k * 5) * 0.03);
        set(logs, boom ? here.w + 1.2 : o.r, boom ? 1.15 : 1, boom ? 1.15 : 1, k);
        if (!boom) mark(0.95);
      } else if (o.kind === "croc") {
        const was = crocAt.get(o.id) ?? o.x, turn = Math.max(-1, Math.min(1, (o.x - was) * 14));
        crocAt.set(o.id, o.x);
        pos.y += -0.055 + Math.sin(t * 1.2 + k * 9) * 0.02 - (ahead > 60 ? (ahead - 60) * 0.03 : 0);
        rot.set(0, -Math.PI / 2 + turn * 0.9, 0);
        set(crocs, 1.05, 1.05, 1.05, k, 0, 1);
        mark(0.55);
      } else if (o.kind === "pool") {
        mark(o.r, 2);
      } else if (!o.done) {
        const kind = o.kind === "lotus" ? 5 : Math.floor(o.s / 34) % 5, up = o.y > 0.05, big = kind === 5 ? 0.86 : 1.05;
        const bob = Math.sin(t * 2 + o.s) * 0.03;
        if (!up) {
          rot.set(0, k * 6.28, 0);
          pos.y += 0.02 + bob * 0.4;
          set(pads, 1.15, 1, 1.15, k);
        }
        pos.y += up ? o.y + 0.25 + bob * 2 : kind === 5 ? 0.08 : 0.26;
        rot.set(kind === 5 ? 0.35 : up ? 1.0 : 0.72, Math.sin(o.s) * 0.35, up ? t * 0.7 : Math.sin(t + o.s) * 0.06);
        set((ahead < 26 ? picks : specks)[kind], big, big, big, k);
      }
    }
    for (const p of g.parts) if (p.kind === "gorge") for (const s of [p.a + 46, p.b - 42]) {
      const ahead = s - g.s;
      if (ahead < -BEHIND || ahead > 170) continue;
      const here = sliceAt(g, s);
      pos.set(here.c, here.l - shared.uL.value - 0.4, -ahead);
      rot.set(0, (p.seed - 0.5) * 0.5, (p.seed - 0.5) * 0.12);
      set(arches, here.w + 1.4, 7.4 + p.seed * 2, 3.4, p.seed);
    }
    for (const h of herds) { h.mesh.instanceMatrix.needsUpdate = true; h.look.needsUpdate = true; }
    near.sort((a, b) => a[0] - b[0]);
    things.forEach((v, i) => { if (near[i]) v.copy(near[i][1]); else v.set(0, 0, 0, 0); });
  };

  let g = newGame(), fresh = true, wide = true, wet = 0, shake = 0, sink = 0, on = 0, yaw = 0, pitch = 0, roll = 0, camX = 0, aimX = 0, level = sliceAt(g, 0).l, foot = 0;
  // Start a little way in, where the river is already worth looking at.
  for (let i = 0; i < 260; i++) { pilot(g); step(g, 1 / 30, true); }
  const settle = () => { const o = sliceAt(g, g.s); level = o.l; camX = o.c + g.x * 0.7; aimX = sliceAt(g, g.s + 15).c; };
  settle();

  const self: River = {
    phase: "title",
    game: () => g,
    tell: () => {},
    play() {
      if (self.phase === "over") { g = newGame(); crocAt.clear(); fresh = true; settle(); beds.forEach((b) => { b.last = -1e9; }); }
      else if (self.phase === "title") takeOver(g);
      sink = 0;
      self.phase = "playing";
    },
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      renderer.getDrawingBufferSize(shared.uRes.value);
      lens.resize(shared.uRes.value.x, shared.uRes.value.y);
      wide = w / h > 1;
      camera.aspect = w / h;
      camera.fov = wide ? 46 : 64;
      camera.updateProjectionMatrix();
      shared.uTall.value = (shared.uRes.value.y * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    },
    frame(time, dt, still) {
      if (self.phase === "paused") return;
      const title = self.phase === "title", over = self.phase === "over";
      // Someone who asked for less motion gets a still picture until they press play.
      if (title && still) dt = 0;
      clock += dt;
      const t = clock;
      let events: Event[] = [];
      if (title) { g.base = Math.max(0, g.s - 60); if (dt) { pilot(g); events = step(g, dt, true); } }
      else if (!over) events = step(g, dt);
      const here = sliceAt(g, g.s), x = here.c + g.x;

      for (const e of events) {
        const at = sliceAt(g, e.s), ex = at.c + e.x, ey = at.l + e.y;
        if (e.kind === "flower" || e.kind === "streak" || e.kind === "mend") {
          const kind = e.kind === "mend" ? 5 : Math.floor(e.s / 34) % 5;
          throwUp(e.kind === "flower" ? 16 : 44, ex, ey + 0.4, e.s + 0.6, e.kind === "flower" ? 2.2 : 3.4, PETAL[kind]);
        } else if (e.kind === "hit") { throwUp(90, ex, ey, e.s + 0.5, 4.4); throwUp(10, ex, ey, e.s, 2, [1, 1, 1], 0.8); wet = 1; shake = still ? 0 : 1; }
        else if (e.kind === "land") { throwUp(70, ex, at.l, e.s + 0.3, 3.2 + e.y); throwUp(8, ex, at.l, e.s, 2, [1, 1, 1], 0.9); wet = Math.max(wet, 0.55); shake = still ? 0 : Math.max(shake, 0.35); }
        else if (e.kind === "crash") { throwUp(120, ex, at.l, e.s, 6); throwUp(14, ex, at.l, e.s, 3, [1, 1, 1], 1.3); shake = still ? 0 : Math.max(shake, 0.3); }
        else if (e.kind === "scrape") throwUp(24, ex, at.l, e.s + 0.4, 2.4);
      }
      if (events.length && self.phase === "playing") self.tell(events, g);

      // Mist stands at the foot of every drop, and the bow throws a little water.
      foot += dt;
      if (foot > 0.07) {
        foot = 0;
        for (const p of g.parts) if (p.drop && p.a + 61 - g.s > -8 && p.a + 61 - g.s < 120) {
          const o = sliceAt(g, p.a + 62.5);
          throwUp(2, o.c + (Math.random() * 2 - 1) * o.w, o.l + 0.3, p.a + 62, 2.4, [1, 1, 1], 1.7);
          throwUp(3, o.c + (Math.random() * 2 - 1) * o.w, o.l, p.a + 61.5, 2.6);
        }
        if (!over && g.y < 0.1 && !small) throwUp(2, x + (Math.random() - 0.5) * 0.5, here.l, g.s + 0.75, 1.0 + Math.abs(g.vx) * 0.10);
      }

      level = fresh ? here.l : damp(level, here.l - 0.15, 4.2, dt);
      shared.uTime.value = t;
      shared.uGrain.value = still ? 0 : time % 7;
      shared.uLight.value = room.light;
      shared.uS.value = g.s;
      shared.uL.value = level;
      shared.uHeight.value = here.l - level;
      shared.uExposure.value = 0.98 - room.light * 0.06;
      wet = damp(wet, 0, 0.9, dt);
      shared.uWet.value = still ? 0 : wet;
      waterRow.value = Math.floor(g.s / WATER) * WATER;
      landRow.value = Math.floor(g.s / LAND) * LAND;
      survey(g, fresh);
      plantBeds(g.s);
      arrange(g, t);

      /* The boat leans into its turns, lifts its bow and rocks when it is knocked. */
      const ahead = sliceAt(g, g.s + 1), bend = Math.atan2(ahead.c - here.c, 1), hurt = g.safe > 0 && !title ? Math.min(1, g.safe) : 0;
      if (over) sink = Math.min(1, sink + dt * 0.55);
      yaw = damp(yaw, -bend - g.vx * 0.055, 10, dt);
      roll = damp(roll, -g.vx * 0.045 + Math.sin(t * 17) * hurt * 0.28, 12, dt);
      pitch = damp(pitch, g.y > 0.1 ? Math.max(-0.6, Math.min(0.5, g.vh * 0.055)) : Math.sin(t * 2.3) * 0.045 + here.foam * Math.sin(t * 6.1) * 0.08, 9, dt);
      const float_ = Math.sin(t * 2.1) * 0.025 + here.foam * Math.sin(t * 7.3) * 0.05;
      boat.position.set(x, g.h - level + (g.y < 0.1 ? float_ : 0) + 0.02 - sink * 0.62, 0);
      boat.rotation.set(pitch - sink * 0.35, yaw + Math.PI / 2, roll + sink * 0.75);
      // Its length runs down the river, so leaning and lifting swap places.
      boat.rotation.order = "YXZ";
      boat.rotation.x = roll + sink * 0.75;
      boat.rotation.z = pitch - sink * 0.35;
      boat.scale.setScalar(0.62 + 0.12 * on);
      paper.uniforms.uSoak.value = damp(paper.uniforms.uSoak.value, over ? 1 : title ? 0 : 1 - g.folds / FOLDS, 3, dt);
      shared.uKeel.value.set(x, g.y, g.vx, g.speed);

      /* The camera: low and beside the boat behind the title, above and behind it in the game. */
      on = damp(on, title ? 0 : 1, fresh && title ? 99 : 1.9, dt);
      const e = on * on * (3 - 2 * on), mix = (a: number, b: number) => a + (b - a) * e;
      const far = sliceAt(g, g.s + 16).c;
      const hold = mix(1, wide ? 0.74 : 0.94), bendy = mix(0.3, wide ? 0.62 : 0.4);
      camX = damp(camX, here.c + g.x * hold, 7, dt);
      aimX = damp(aimX, far * bendy + (here.c + g.x * (wide ? hold - 0.12 : hold)) * (1 - bendy), 3.2, dt);
      shake = damp(shake, 0, 5, dt);
      const beside = wide ? -1.55 : 0, look = title && !still ? (room.x / innerWidth - 0.5) * 0.5 : 0;
      const jx = (Math.sin(t * 61) + Math.sin(t * 43.7)) * 0.05 * shake, jy = Math.sin(t * 57) * 0.06 * shake;
      camera.position.set(camX + mix(beside + look, 0) + Math.sin(t * 0.6) * 0.04 + jx, mix(wide ? 1.55 : 1.9, wide ? 3.35 : 4.4) + (g.h - level) * 0.16 + Math.sin(t * 0.9) * 0.03 + jy, mix(wide ? 4.9 : 6.4, wide ? 7.0 : 8.4));
      camera.lookAt(aimX + mix(beside * 1.15 + look * 2, 0), mix(wide ? 1.25 : 1.9, -0.7) + (g.h - level) * 0.25, -11);
      camera.rotateZ((-g.vx * 0.0045 - (far - here.c) * 0.004) * (still ? 0 : 1) + shake * Math.sin(t * 39) * 0.008);
      camera.updateMatrixWorld();
      shared.uUnproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      fresh = false;

      water.step(t);
      sky.visible = surface.visible = spray.visible = false;
      lens.reflect(scene, camera, here.l - level);
      sky.visible = surface.visible = spray.visible = true;
      lens.shoot(scene, camera);
    },
    dispose() {
      trash.forEach((d) => d.dispose());
      renderer.dispose();
    },
  };
  return self;
}
