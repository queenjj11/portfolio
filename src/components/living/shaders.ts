import { paletteGlsl } from "@/lib/palette";

/** The moods, in the order the shader knows them. */
export const MOODS = ["pond", "fall", "wind", "deep", "shore"] as const;
export type Mood = (typeof MOODS)[number];

export const noiseGlsl = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= 0.5; }
  return v;
}
// Light bent by moving water gathers into a web. Two drifting fields, bright where they agree.
float web(vec2 p, float t) {
  vec2 w = vec2(noise(p * 0.9 + t * 0.21), noise(p * 0.9 - t * 0.17 + 5.2));
  float a = noise(p * 1.7 + w * 1.7 + t * 0.13), b = noise(p * 1.9 - w * 1.5 - t * 0.11 + 9.0);
  return pow(1.0 - abs(a - b), 13.0);
}`;

export const waterFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uInk, uVel, uCode;
uniform float uMood, uTime, uAspect, uLight, uScroll, uCols, uRows;
uniform vec2 uEdge;    // where the section starts and ends on screen, 1 = top
uniform vec2 uBeam;
uniform float uPresence;
${paletteGlsl}
${noiseGlsl}

vec3 two(vec3 n, vec3 d) { return mix(n, d, uLight); }

void main() {
  vec2 k = vec2(uAspect, 1.0);
  vec2 flow = texture2D(uVel, vUv).xy;
  vec2 uv = vUv - flow * 0.05;
  vec2 p = uv * k;
  vec2 q = p + vec2(0.0, -uScroll * 0.7);
  float t = uTime;
  vec3 wasabi = two(n_wasabi, d_teal), warm = two(n_salmon, d_persimmon), teal = two(n_teal, vec3(0.62, 0.76, 0.62));
  vec3 col;

  if (uMood < 0.5) {
    // A pond at night: slow light on the bottom, lit most where the pointer hangs over it.
    col = two(n_room, d_room);
    float body = fbm(q * 1.3 + t * 0.03);
    col = mix(col, teal, smoothstep(0.42, 0.85, body) * 0.42);
    // Fine lines over broad ones, so it reads as light on a pond floor and not as a pattern.
    float net = web(q * 5.2 + flow, t * 1.2) * 0.65 + web(q * 9.5 + 3.0 + flow, t * 1.6) * 0.35;
    float pool = 0.35 + 0.65 * smoothstep(0.35, 0.7, noise(q * 1.1 + t * 0.05));
    col = mix(col, wasabi, net * pool * 0.24);
    col = mix(col, warm, web(q * 5.2 + 0.05, t * 1.2) * pool * 0.13);
  } else if (uMood < 1.5) {
    // A waterfall made of source code.
    col = two(n_deep, d_deep);
    vec2 away = (vUv - uBeam) * k;
    float near = exp(-dot(away, away) * 26.0) * uPresence;
    // The stream parts around the pointer, like round a hand.
    float x = vUv.x - away.x / k.x * near * 0.55;
    float y = vUv.y - flow.y * 0.1;
    float sheet = noise(vec2(x * uAspect * 26.0, y * 1.6 + t * 1.1)) * 0.6 + noise(vec2(x * uAspect * 70.0, y * 3.0 + t * 1.9)) * 0.4;
    float stream = smoothstep(0.32, 0.75, noise(vec2(x * uAspect * 3.2 + 4.0, t * 0.05)));
    col = mix(col, teal, sheet * (0.16 + stream * 0.34));

    float c = x * uCols, id = floor(c);
    float speed = 0.05 + hash(vec2(id, 3.1)) * 0.10;
    float phase = hash(vec2(id, 7.7));
    vec2 at = vec2((mod(id * 7.0, 48.0) + fract(c)) / 48.0, y * uRows / 40.0 + t * speed + phase);
    float ink = texture2D(uCode, at).r;
    float tail = fract(y * 0.75 + t * speed * 1.7 + phase * 3.0);
    float glow = exp(-tail * 3.2) * smoothstep(0.0, 0.015, tail);
    float drop = max(0.0, uEdge.x - vUv.y);
    // Strong where it goes over the edge, thinner further down where there is text to read.
    float strength = mix(0.17, 0.62, exp(-max(0.0, drop - 0.2) * 3.0)) * (0.35 + stream * 0.65);
    col = mix(col, two(mix(n_wasabi, n_paper, glow * glow), d_teal), ink * min(0.85, (0.18 + glow) * strength + near * 0.30));
    // Spray at the lip and where it lands.
    float mist = fbm(vec2(p.x * 3.0, vUv.y * 4.0 + t * 0.35));
    col = mix(col, two(n_paper, vec3(1.0, 0.99, 0.92)), exp(-drop * 26.0) * (0.25 + mist * 0.5) * step(vUv.y, uEdge.x));
    col = mix(col, two(n_paper, vec3(1.0, 0.99, 0.92)), exp(-max(0.0, vUv.y - uEdge.y) * 9.0) * smoothstep(0.25, 0.85, mist) * 0.55);
  } else if (uMood < 2.5) {
    // Wind over long grass, seen only by what it moves.
    col = two(n_room, d_room);
    vec2 w = q * vec2(0.9, 1.0) + vec2(-t * 0.10, 0.0);
    float bend = fbm(w * 1.2) * 1.6;
    float blade = noise(vec2(w.x * 1.3 + bend, (q.y + bend * 0.22) * 34.0));
    float gust = smoothstep(0.38, 0.75, noise(w * 1.5 - t * 0.16));
    col = mix(col, two(n_lit, d_lit), smoothstep(0.35, 0.8, bend * 0.55) * 0.42);
    col = mix(col, wasabi, smoothstep(0.62, 0.95, blade) * gust * 0.17);
    col = mix(col, warm, smoothstep(0.75, 1.0, noise(vec2(w.x * 1.1 + bend, (q.y + bend * 0.22) * 21.0 + 8.0))) * gust * 0.16);
  } else if (uMood < 3.5) {
    // Below the surface, after the wave.
    float up = 1.0 - clamp((uEdge.x - vUv.y) * 0.55, 0.0, 1.0);
    col = mix(two(n_deep, d_deep), teal, up * up * 0.62);
    float lean = p.x - (1.0 - vUv.y) * 0.35;
    float shaft = noise(vec2(lean * 5.0, t * 0.12)) * noise(vec2(lean * 13.0 + 4.0, t * 0.17));
    col = mix(col, two(n_wasabi, vec3(1.0, 0.99, 0.9)), smoothstep(0.22, 0.75, shaft) * up * 0.34);
    col = mix(col, wasabi, web(q * vec2(4.4, 9.0), t) * up * up * 0.18);
  } else {
    // A beach at the end of the page. The water comes up the sand and slides back.
    col = two(n_room, d_room);
    float grain = hash(floor(gl_FragCoord.xy * 0.5));
    float dunes = fbm(q * vec2(1.4, 4.0));
    col = mix(col, two(n_lit, d_lit), smoothstep(0.4, 0.8, dunes) * 0.35 + step(0.985, grain) * 0.3);
    float shape = (fbm(vec2(p.x * 1.6, t * 0.05)) - 0.45) * 0.30 + (noise(vec2(p.x * 7.0, t * 0.22)) - 0.5) * 0.035;
    float wet = -1.0;
    for (int i = 0; i < 2; i++) {
      float cycle = fract(t * 0.085 + float(i) * 0.5);
      // Quick up the beach, slow back down.
      float run = cycle < 0.38 ? sin(cycle / 0.38 * 1.5708) : 0.5 + 0.5 * cos((cycle - 0.38) / 0.62 * 3.1416);
      float line = uEdge.y + 0.10 + run * 0.34 + shape * (0.6 + run) + flow.y * 0.06;
      float inside = line - vUv.y;
      wet = max(wet, uEdge.y + 0.10 + 0.34 + shape * 1.6 - vUv.y);
      float fade = cycle < 0.38 ? 1.0 : 1.0 - smoothstep(0.6, 1.0, cycle) * 0.8;
      float water = smoothstep(0.0, 0.05, inside);
      col = mix(col, two(n_teal * 0.82, vec3(0.60, 0.77, 0.66)), water * 0.62 * fade);
      float lace = web(vec2(p.x * 5.0, inside * 9.0 + float(i) * 4.0), t * 1.3);
      vec3 foam = two(n_paper, vec3(1.0, 0.99, 0.93));
      col = mix(col, foam, water * lace * exp(-inside * 6.5) * 0.42 * fade);
      float edge = smoothstep(-0.003, 0.004, inside) * exp(-max(inside, 0.0) * (55.0 + noise(vec2(p.x * 30.0, t)) * 60.0));
      col = mix(col, foam, edge * 0.62 * fade);
    }
    col = mix(col, two(n_deep, d_deep * 0.95), smoothstep(-0.01, 0.06, wet) * 0.22);
  }

  // Ink the pointer leaves behind.
  vec3 ink = texture2D(uInk, vUv).rgb;
  float cap = mix(0.40, 0.46, uLight);
  col = mix(col, two(n_persimmon, n_salmon), min(cap, ink.r * 0.5));
  col = mix(col, two(n_wasabi, d_wasabi), min(cap, ink.g * 0.45));
  col = mix(col, two(n_salmon, d_teal), min(cap, ink.b * 0.4));
  gl_FragColor = vec4(col + (hash(gl_FragCoord.xy + fract(t)) - 0.5) * 0.012, 1.0);
}`;

export const driftVert = /* glsl */ `
attribute vec4 aPlace;  // x, y in CSS px from the top left, size, depth
attribute vec3 aTurn;   // spin, tumble, kind
uniform vec2 uSize;
varying vec2 vP;
varying float vDepth, vKind, vFace;
void main() {
  vP = position.xy * 2.0;
  vDepth = aPlace.w;
  vKind = aTurn.z;
  float c = cos(aTurn.y);
  vFace = c;
  vec2 s = position.xy * vec2(1.0, max(abs(c), 0.12)) * aPlace.z;
  float a = cos(aTurn.x), b = sin(aTurn.x);
  s = mat2(a, b, -b, a) * s;
  vec2 at = vec2(aPlace.x, uSize.y - aPlace.y) + s;
  gl_Position = vec4(at / uSize * 2.0 - 1.0, 0.0, 1.0);
}`;

export const driftFrag = /* glsl */ `
precision highp float;
varying vec2 vP;
varying float vDepth, vKind, vFace;
uniform float uBubble, uLight, uFade;
${paletteGlsl}
void main() {
  vec2 p = vP;
  float soft = mix(0.22, 0.05, vDepth);
  vec3 col; float a;
  float r = length(p);
  if (vKind < 1.5) {
    // Leaf: two arcs, a midrib and veins.
    float w = 0.42 * (1.0 - p.x * p.x) * (1.0 - 0.25 * p.x);
    a = smoothstep(0.0, soft, w - abs(p.y)) * step(abs(p.x), 1.0);
    float rib = 1.0 - smoothstep(0.0, 0.05, abs(p.y));
    float vein = 1.0 - smoothstep(0.0, 0.09, abs(fract(p.x * 4.0 - abs(p.y) * 3.0) - 0.5));
    col = vKind < 0.5 ? mix(n_wasabi, d_teal, uLight) : n_persimmon;
    col = mix(col, col * 0.62, max(rib, vein * 0.5));
  } else {
    // Petal: a rounded heart, pale at the base.
    vec2 q = p * vec2(1.0, 1.15);
    float ang = atan(q.y, q.x + 0.75);
    float R = 1.55 * (1.0 - 0.14 * exp(-ang * ang * 60.0)) * pow(max(cos(ang * 1.7), 0.0), 0.55);
    a = smoothstep(0.0, soft * 1.4, R - length(q + vec2(0.75, 0.0)));
    col = mix(mix(n_paper, n_salmon, smoothstep(-0.9, 0.4, p.x)), n_persimmon, smoothstep(0.2, 1.0, p.x) * 0.35);
  }
  col *= 0.78 + 0.22 * vFace;
  // Under water everything that drifts is a bubble.
  float ring = smoothstep(0.62, 0.86, r) * (1.0 - smoothstep(0.86, 0.95, r)) + (1.0 - smoothstep(0.0, 0.16, length(p - vec2(-0.32, 0.38)))) + 0.10 * step(r, 0.88);
  col = mix(col, mix(n_paper, d_teal, uLight), uBubble);
  a = mix(a, ring * 0.7, uBubble);
  gl_FragColor = vec4(col, a * mix(0.28, 0.9, vDepth) * uFade);
}`;
