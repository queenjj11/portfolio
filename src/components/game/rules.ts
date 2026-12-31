/**
 * The boat game with no drawing in it: a river that never repeats, the things
 * that move in it, and the boat. Distances are metres down the river (`s`) and
 * metres from its middle (`x`). There is always a way through: the river is
 * laid around an open line, and everything that moves stops short of it.
 */
export type Kind = "rock" | "drift" | "boom" | "fall" | "croc" | "pool" | "flower" | "lotus";
export type Thing = {
  id: number; kind: Kind; s: number; x: number; r: number; done: boolean; seed: number;
  /** Where a moving thing starts, or how high a flower hangs. */
  from: number; y: number;
  /** A crocodile may swim between these. */
  lo: number; hi: number;
};
export type Reach = "garden" | "fork" | "gorge" | "falls" | "lagoon" | "rapids";
type Part = { kind: Reach; a: number; b: number; side: number; drop: number; seed: number };
type Node = { s: number; x: number };
export type Slice = { c: number; w: number; l: number; gorge: number; io: number; iw: number; foam: number };

export const FAR = 190;
export const FOLDS = 3;
export const DROP = 3.6;
const START = 13, TOP = 27, GRAVITY = 24, JUMP = 8.8, ACROSS = 9.6;
const BOAT = 0.45;

const { min, max, abs, sin, exp, sign, floor } = Math;
const smooth = (a: number, b: number, v: number) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (v: number, a: number, b: number) => max(a, min(b, v));
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export type Game = ReturnType<typeof newGame>;
export type Event = { kind: "flower" | "streak" | "mend" | "hit" | "over" | "land" | "scrape" | "crash" | "reach"; s: number; x: number; y: number };

export function newGame(seed = floor(Math.random() * 1e9)) {
  const g = {
    seed, random: random(seed), s: 0, x: 0, vx: 0,
    /** Height of the boat and how fast it rises, on the same scale as the water level. */
    h: 0, vh: 0, y: 0, speed: START,
    flowers: 0, points: 0, streak: 0, folds: FOLDS, safe: 0, over: false, scrape: 0,
    /** Where this run began. The river is laid easier near it. */
    base: 0,
    /** Drops and reaches already left behind. */
    fell: 0, count: 0,
    parts: [] as Part[], line: [{ s: -40, x: 0 }, { s: 40, x: 0 }] as Node[], things: [] as Thing[], id: 0, laid: 0, reach: 0,
    /** Steering: held keys, or a place to go to. */
    dir: 0 as -1 | 0 | 1, aim: null as number | null,
  };
  g.h = sliceAt(g, 0).l;
  extend(g);
  return g;
}

export const metresOf = (g: Game) => floor(g.s - g.base);
export const scoreOf = (g: Game) => metresOf(g) + g.points;
/** Every eight flowers in a row raises what the next ones are worth, up to five times. */
export const multiplier = (g: Game) => min(5, 1 + floor(g.streak / 8));
const pace = (g: Game, s: number) => min(TOP, START + max(0, s - g.base) * 0.0088);
/** 0 at the start, 1 once the river is as hard as it gets. */
const heat = (g: Game, s: number) => min(1, max(0, s - g.base) / 1700);

/** The shape of the river at one place. */
export function sliceAt(g: { parts: Part[]; seed: number; fell: number }, s: number): Slice {
  const k = g.seed % 628 / 100, calm = smooth(20, 130, s);
  const o: Slice = {
    c: calm * (8 * sin(s * 0.0205 + k) + 3.6 * sin(s * 0.047 + k * 2.3)) , w: 5.9 + 0.9 * sin(s * 0.061 + k) + 0.4 * sin(s * 0.17),
    l: -0.022 * s - g.fell, gorge: 0, io: 0, iw: 0, foam: 0,
  };
  for (const p of g.parts) {
    if (s < p.a - 1) break;
    if (p.drop) o.l -= p.drop * smooth(p.a + 58, p.a + 60.6, s);
    if (s > p.b + 1) continue;
    const e = smooth(p.a, p.a + 22, s) * smooth(p.b, p.b - 22, s);
    if (p.kind === "gorge") { o.gorge = e; o.w += (4.9 - o.w) * e; }
    if (p.kind === "falls") { o.gorge = e * 0.55; o.w += (5.4 - o.w) * e; o.foam = smooth(p.a + 48, p.a + 59, s) * exp(-max(0, s - p.a - 61) / 13); }
    if (p.kind === "lagoon") o.w += (10.6 - o.w) * e;
    if (p.kind === "rapids") { o.foam = e * 0.75; o.gorge = e * 0.18; o.w += (6.2 - o.w) * e; }
    if (p.kind === "fork") {
      o.w += (10.4 - o.w) * e;
      // The island is pointed at both ends and sits a little to one side, so one way is wider.
      const t = clamp((s - p.a - 26) / (p.b - p.a - 52), 0, 1);
      o.iw = 3.1 * max(0, sin(t * Math.PI)) ** 0.62;
      o.io = p.side * 1.5;
    }
  }
  return o;
}

/** The open way through at one place. */
export function lineAt(g: Game, s: number) {
  let i = 1;
  while (i < g.line.length - 1 && g.line[i].s < s) i++;
  const a = g.line[i - 1], b = g.line[i];
  return a.x + (b.x - a.x) * smooth(a.s + 2.5, b.s - 2.5, s);
}

const FIRST: Reach[] = ["garden", "fork", "rapids", "gorge", "falls", "lagoon"];
const LONG: Record<Reach, [number, number]> = { garden: [90, 40], fork: [130, 40], gorge: [120, 50], falls: [120, 10], lagoon: [130, 40], rapids: [100, 40] };

/** Adds reaches, and what is in them, until the river is laid well past the horizon. */
function extend(g: Game) {
  while (g.laid < g.s + FAR + 60) {
    const n = g.count++, last = g.parts.at(-1)?.kind, r = g.random;
    let kind = FIRST[n] ?? (["fork", "gorge", "falls", "lagoon", "rapids", "garden"] as Reach[])[floor(r() * 6)];
    if (kind === last) kind = kind === "fork" ? "gorge" : "fork";
    const a = g.parts.at(-1)?.b ?? 0, long = LONG[kind][0] + r() * LONG[kind][1];
    const p: Part = { kind, a, b: a + long, side: r() < 0.5 ? -1 : 1, drop: kind === "falls" ? DROP : 0, seed: r() };
    g.parts.push(p);
    furnish(g, p);
    g.laid = p.b;
  }
}

function furnish(g: Game, p: Part) {
  const r = g.random;
  const put = (kind: Kind, s: number, x: number, size: number, more: Partial<Thing> = {}) =>
    g.things.push({ id: g.id++, kind, s, x, r: size, done: false, seed: r(), from: x, y: 0, lo: x, hi: x, ...more });
  /** Which side of the island the line takes, or 0 where there is none. */
  let branch = 0, lotus = false;
  let s = max(p.a + (p.a === 0 ? 44 : 8), g.line.at(-1)!.s + 9);
  while (s < p.b - 4) {
    const v = pace(g, s), hard = heat(g, s), o = sliceAt(g, s), prev = g.line.at(-1)!;
    // The channel the line may use here.
    let lo = -o.w + 1.35, hi = o.w - 1.35;
    if (p.kind === "fork" && s > p.a + 14 && s < p.b - 18) {
      branch ||= prev.x > o.io + 0.5 ? 1 : prev.x < o.io - 0.5 ? -1 : r() < 0.5 ? -1 : 1;
      const wide = max(o.iw, 1.6);
      if (branch > 0) lo = max(lo, o.io + wide + 1.35);
      else hi = min(hi, o.io - wide - 1.35);
    }
    const reach = (s - prev.s - 5) * (ACROSS / v) * 0.52;
    const swing = (r() * 2 - 1) * (hi - lo) * 0.62, mid = (lo + hi) / 2;
    const x = clamp(clamp(clamp(prev.x + swing, lo, hi) * 0.8 + mid * 0.2, prev.x - reach, prev.x + reach), min(lo, prev.x + reach), max(hi, prev.x - reach));
    g.line.push({ s, x });

    /** Something of half-width `size` as near the line as is fair, on either side. */
    const beside = (size: number, side = r() < 0.5 ? -1 : 1, spare = 0) => {
      const near = size + BOAT + 0.62 + spare, room = o.w - 0.4;
      for (const way of [side, -side]) if (abs(x + way * near) < room) return { at: x + way * (near + r() * 0.5), way };
      return null;
    };
    const inIsland = (at: number, size: number) => o.iw > 0.2 && abs(at - o.io) < o.iw + size * 0.5;
    const rock = (size: number, side?: number, at = s) => {
      const b = beside(size, side);
      if (b && !inIsland(b.at, size)) put("rock", at, b.at, size);
    };
    const drift = (side?: number) => {
      const b = beside(1.75, side, 0.1);
      if (b && !inIsland(b.at, 1.7)) put("drift", s, b.at, 1.75, { from: b.way * (o.w + 2.2) });
    };
    const croc = () => {
      const b = beside(0.8);
      if (!b || inIsland(b.at, 0.8)) return;
      const out = b.way * (o.w - 0.8);
      put("croc", s, out, 0.8, { lo: min(b.at, out), hi: max(b.at, out), from: out });
    };
    /** A run of flowers along the line up to here. */
    const trail = (n: number, up = 0) => {
      for (let i = 0; i < n; i++) put("flower", s - (n - 1) * 1.6 + i * 3.2, NaN, 0.6, { y: up ? up * sin(((i + 1) / (n + 1)) * Math.PI) : 0 });
    };

    const falls = p.a + 60, roll = r();
    if (p.kind === "falls" && s > falls - 14 && s < falls + 16) {
      // Nothing solid near the drop: only flowers in the air over it.
      if (s < falls + 4) for (let i = 0; i < 5; i++) put("flower", falls + 1.5 + i * 2.6, x, 0.7, { y: DROP * 0.86 - i * 0.10 - i * i * 0.13 });
      s = max(s + 12, falls + 20);
      const next = sliceAt(g, s);
      g.line.push({ s: falls + 14, x: clamp(x, -next.w + 1.5, next.w - 1.5) });
      continue;
    } else if (p.kind === "gorge") {
      if (roll < 0.52) { const b = beside(1.05); if (b) put("fall", s, b.at, 1.05, { from: b.way * o.w }); if (r() < hard) rock(0.8); trail(3); }
      else if (roll < 0.74) { put("boom", s, 0, o.w, {}); trail(3, 1.35); }
      else { rock(1.0); rock(0.8); }
    } else if (p.kind === "lagoon") {
      if (roll < 0.34) { const b = beside(1.0, undefined, 0.75); if (b) put("pool", s, b.at, 1.0); trail(3); }
      else if (roll < 0.70) { croc(); if (r() < 0.4 + hard * 0.4) croc(); trail(4); }
      else { drift(); trail(3); }
    } else if (p.kind === "rapids") {
      rock(0.8 + r() * 0.5, 1);
      rock(0.8 + r() * 0.5, -1);
      if (roll < 0.35) trail(4);
    } else if (p.kind === "fork") {
      if (roll < 0.36) drift(); else if (roll < 0.62) rock(0.9 + r() * 0.3); else if (roll < 0.62 + hard * 0.3) croc();
      trail(roll > 0.4 ? 4 : 2);
      // The way that mends the boat is always the narrow one.
      if (!lotus && branch === p.side && o.iw > 2.4) { lotus = true; put("lotus", s + 7, NaN, 0.75); }
      // The other way round has its own trouble, and room to pass it.
      if (o.iw > 2.2 && r() < 0.55) { const edge = -branch * (o.w - 1.0); put("rock", s, edge, 0.85); }
    } else {
      if (roll < 0.30) { rock(0.9 + r() * 0.4); trail(4); }
      else if (roll < 0.56 && s > 70) { drift(); trail(3); }
      else if (roll < 0.76 && s > 70) { put("boom", s, 0, o.w, {}); trail(3, 1.35); }
      else { rock(1.0, 1); rock(0.8, -1); }
    }
    s += 9 + v * (0.86 - hard * 0.26) + r() * 6;
  }
  // Flowers strung along the line take their place once the line is known.
  for (const t of g.things) if (Number.isNaN(t.x)) t.x = t.from = lineAt(g, t.s);
}

export function jump(g: Game) {
  if (g.y > 0.05 || g.over) return false;
  g.vh = JUMP;
  g.h += 0.06;
  return true;
}

/** Where a thing is at this moment. What moves is timed by how near the boat is, so it plays out the same at any speed. */
export function placeOf(g: { s: number }, t: Thing) {
  const ahead = t.s - g.s;
  if (t.kind === "drift") {
    const p = smooth(74, 13, ahead);
    return { x: t.from + (t.x - t.from) * p, y: 0, p };
  }
  if (t.kind === "fall") {
    const p = clamp((56 - ahead) / 24, 0, 1), down = p * p;
    return { x: t.from + (t.x - t.from) * min(1, p * 1.05), y: 12 * (1 - down), p };
  }
  return { x: t.x, y: t.y, p: 1 };
}

/** Hands the boat behind the title to the visitor: same river, clear water for a moment, and a fresh count. */
export function takeOver(g: Game) {
  Object.assign(g, { base: g.s, flowers: 0, points: 0, streak: 0, folds: FOLDS, safe: 1, dir: 0, aim: null });
  g.things = g.things.filter((t) => t.kind === "flower" || t.kind === "lotus" || t.s < g.s - 3 || t.s > g.s + 42);
}

/** Steers down the open line. Used behind the title, and to prove the river can always be sailed. */
export function pilot(g: Game) {
  g.dir = 0;
  g.aim = lineAt(g, g.s + g.speed * 0.20);
  for (const t of g.things) if (t.kind === "boom" && !t.done && t.s - g.s > 0 && t.s - g.s < g.speed * 0.37) jump(g);
}

/** Moves the game on by `dt` seconds. `tame` keeps the boat whole, for the title. */
export function step(g: Game, dt: number, tame = false): Event[] {
  if (g.over) return [];
  const events: Event[] = [];
  const tell = (kind: Event["kind"], s = g.s, x = g.x, y = g.y) => events.push({ kind, s, x, y });
  const here = sliceAt(g, g.s);
  g.speed = pace(g, g.s) * (1 + here.foam * 0.10) * (g.scrape > 0 ? 0.86 : 1);
  const travel = g.speed * dt, before = g.s;
  g.s += travel;
  extend(g);

  let want = g.dir * ACROSS;
  if (g.aim !== null && !g.dir) want = clamp((g.aim - g.x) * 9, -ACROSS * 1.2, ACROSS * 1.2);
  for (const t of g.things) if (t.kind === "pool" && g.y < 0.3) {
    const dx = t.x - g.x, ds = t.s - g.s, d = Math.hypot(dx, ds);
    if (d < 5) want += (sign(dx) * 3.4 * (1 - d / 5)) / (1 + 0.2 / (abs(dx) + 0.1));
  }
  g.vx += (want - g.vx) * (1 - exp(-(g.y > 0.05 ? 5 : 11) * dt));
  g.x += g.vx * dt;

  const o = sliceAt(g, g.s);
  g.scrape = max(0, g.scrape - dt);
  const edge = o.w - 0.55;
  if (abs(g.x) > edge) {
    if (abs(g.vx) > 3 && g.scrape === 0) { tell("scrape"); g.scrape = 0.5; }
    g.x = sign(g.x) * edge;
    g.vx *= -0.25;
  }
  const hurt = () => {
    if (g.safe > 0) return;
    g.streak = 0;
    g.safe = 1.7;
    tell("hit");
    if (tame) return;
    if (--g.folds <= 0) { g.over = true; tell("over"); }
  };
  // The island: running onto its point hurts, brushing along its side does not.
  if (o.iw > 0.15 && abs(g.x - o.io) < o.iw + 0.5) {
    const side = sign(g.x - o.io) || 1, deep = o.iw + 0.5 - abs(g.x - o.io);
    if (deep > 0.55 && g.y < 0.8) hurt();
    g.x = o.io + side * (o.iw + 0.5);
    g.vx = side * max(1.5, abs(g.vx) * 0.3);
  }

  // Up and down: over a drop the water falls away and the boat flies.
  const flying = g.y > 0.35;
  g.vh -= GRAVITY * dt;
  g.h += g.vh * dt;
  if (g.h <= o.l) {
    if (flying && g.vh < -4) tell("land", g.s, g.x, min(1.6, -g.vh / 9));
    g.h = o.l;
    g.vh = max(-0.5, (o.l - here.l) / max(dt, 1e-3));
    if (g.vh < -3) g.vh = -3;
  }
  g.y = g.h - o.l;
  g.safe = max(0, g.safe - dt);

  for (const t of g.things) {
    if (t.kind === "croc") {
      // It swims to where the boat is, as far as it is allowed.
      const ahead = t.s - g.s;
      if (ahead < 70 && ahead > 3) t.x += clamp((clamp(g.x, t.lo, t.hi) - t.x) * 2, -3.4, 3.4) * dt;
    }
    if (t.kind === "fall" && !t.done && t.s - before > 32 && t.s - g.s <= 32) tell("crash", t.s, t.x, 1);
    if (t.done) continue;
    const soft = t.kind === "flower" || t.kind === "lotus";
    const deep = soft ? 0.9 : t.kind === "drift" || t.kind === "boom" ? 0.5 : t.r * 0.62 + 0.25;
    if (before - t.s > deep || t.s - g.s > deep) continue;
    const at = placeOf(g, t), aside = abs(g.x - at.x);
    if (soft) {
      if (aside > t.r + 0.62 || abs(g.y - t.y) > 1.15) continue;
      t.done = true;
      g.flowers++;
      g.streak++;
      g.points += (t.kind === "lotus" ? 50 : 10) * multiplier(g);
      const mend = t.kind === "lotus" && g.folds < FOLDS;
      if (mend) g.folds++;
      tell(mend ? "mend" : g.streak % 8 === 0 && g.streak <= 32 ? "streak" : "flower", t.s, t.x, t.y);
      continue;
    }
    const tall = t.kind === "drift" || t.kind === "boom" ? 0.48 : t.kind === "pool" || t.kind === "croc" ? 0.42 : t.r * 0.9;
    const wide = t.kind === "boom" ? 99 : t.kind === "pool" ? 0.75 : t.r + BOAT - 0.12;
    if (g.y < tall && aside < wide) { t.done = true; hurt(); }
  }
  if (g.things.length && g.things[0].s < g.s - 26) g.things = g.things.filter((t) => t.s > g.s - 26);
  while (g.line.length > 3 && g.line[2].s < g.s - 30) g.line.shift();
  const now = g.count - g.parts.filter((p) => p.a > g.s).length;
  while (g.parts[0].b < g.s - 40) g.fell += g.parts.shift()!.drop;
  if (now > g.reach) { g.reach = now; if (now > 1) tell("reach"); }
  return events;
}

/** The kind of water the boat is in. */
export const reachOf = (g: Game) => g.parts.findLast((p) => p.a <= g.s)?.kind ?? "garden";
