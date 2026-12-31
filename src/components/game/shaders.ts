import { petalGlsl } from "@/components/flora/shaders";
import { skyGlsl } from "@/components/real/sky";
import { waterGlsl } from "@/components/real/water";

/** Samples of the river kept on the graphics card: two a metre. */
export const SAMPLES = 512;
export const NEAR = 6;

/** The river's shape, the same numbers the rules use, plus the ground beside it. */
const riverGlsl = /* glsl */ `
uniform highp sampler2D uRiver;
uniform float uS, uFirst, uL;      // boat's place, first sample's place, height that counts as zero
vec4 riv(float s, int row) {
  float k = clamp((s - uFirst) * 2.0, 0.0, ${SAMPLES - 2}.0), i = floor(k);
  return mix(texelFetch(uRiver, ivec2(int(i), row), 0), texelFetch(uRiver, ivec2(int(i) + 1, row), 0), k - i);
}
`;

const groundGlsl = /* glsl */ `
/** Height of the ground above the water, d metres back from the edge. */
float ground(float s, float side, float d, float gorge, float level) {
  vec4 a = textureLod(uFoam, vec2(s * 0.017 + side * 0.31, d * 0.021 + side * 0.17), 1.0), b = textureLod(uFoam, vec2(s * 0.083 - side * 0.2, d * 0.09), 0.0);
  float n = a.b - 0.5, m = b.a - 0.5;
  float soft = d < 0.0 ? d * 0.55 : 0.05 + d * 0.16 + (n * 0.9 + m * 0.55) * min(d, 5.0) * 0.45 + smoothstep(7.0, 46.0, d) * (6.0 + 16.0 * a.a);
  float cliff = d < 0.0 ? d * 1.6 : (10.5 + 9.0 * n) * (1.0 - exp(-max(0.0, d - 0.25 - m * 1.3) * 1.5)) + (m + 0.5) * min(d, 1.0) * 1.5 + d * 0.12;
  return mix(soft, cliff, gorge);
}`;

const common = /* glsl */ `
${skyGlsl}
uniform sampler2D uFoam;
uniform float uTime;
const float AIR = 0.0072;
vec3 haze(vec3 c, vec3 at) { return airy(c, at, cameraPosition, AIR); }
/** One broken pixel would be smeared across the picture by the glow, so none may leave. */
vec4 whole(vec3 c, float a) { return any(isnan(c)) || any(isinf(c)) ? vec4(0.0, 0.0, 0.0, a) : vec4(clamp(c, 0.0, 200.0), a); }
vec3 unit(vec3 v) { float l = length(v); return l > 1e-5 ? v / l : vec3(0.0, 1.0, 0.0); }
/** Light on anything solid: a low sun, the whole sky, a little shine, and light that comes through leaves. */
vec3 lit(vec3 c, vec3 at, vec3 n, float gloss, float hollow, float thin, vec3 around, vec3 seen) {
  vec3 view = normalize(cameraPosition - at), sun = SUN;
  float d = dot(n, sun), rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 4.0);
  vec3 sky = around * hollow;
  // Bounced light keeps shadows from turning one flat colour.
  sky = mix(sky, vec3(dot(sky, vec3(0.3, 0.5, 0.2))), 0.30);
  vec3 col = c * (SUNLIGHT * 0.42 * max(d, 0.0) * hollow + sky * 1.35);
  col += pow(max(c, 0.0), vec3(1.25)) * SUNLIGHT * thin * (0.22 + max(-d, 0.0)) * 0.62 * hollow;
  vec3 h = normalize(view + sun);
  col += SUNLIGHT * pow(max(dot(n, h), 0.0), mix(8.0, 90.0, gloss)) * gloss * 0.22 * hollow;
  col += seen * (0.03 + 0.5 * rim) * gloss * hollow;
  return col;
}
/** What a glossy surface mirrors. */
vec3 shine(vec3 at, vec3 n) { return skyAt(reflect(normalize(at - cameraPosition), n) * vec3(1.0, 0.8, 1.0) + vec3(0.0, 0.05, 0.0), 5.0); }`;

/** Sky light and haze change slowly, so ground and plants work them out per corner and not per pixel. */
const softVert = /* glsl */ `
${skyGlsl}
varying vec3 vAround; varying vec4 vHaze;
void soften(vec3 at, vec3 n) {
  vAround = ambient(n);
  vec3 d = at - cameraPosition;
  float far = length(d);
  vHaze = vec4(skyAt(vec3(d.x, max(0.02, abs(d.y) * 0.2) * far * 0.02, d.z), 3.5), 1.0 - exp(-far * far * 0.0072 * 0.0072));
}`;

/* ── Water ─────────────────────────────────────────────────── */

export const riverVert = /* glsl */ `
uniform sampler2D uFoam;
uniform float uTime, uRow;
uniform vec4 uThings[14];
${riverGlsl}
varying vec3 vAt; varying vec2 vRiver; varying vec4 vA, vB; varying float vSlope;
void main() {
  // Rows stay on the river while the boat moves, so the drops never shimmer.
  float s = uRow + position.y;
  vec4 a = riv(s, 0), b = riv(s, 1);
  float x = position.x * (a.y + 1.6);
  vSlope = (riv(s + 0.4, 0).z - riv(s - 0.4, 0).z) / 0.8;
  float y = a.z - uL, wild = b.z;
  y += (sin(s * 0.9 - uTime * 2.6 + x * 0.5) * 0.035 + sin(s * 1.9 - uTime * 3.9 - x * 0.9) * 0.018) * (0.45 + wild * 4.0);
  y += (textureLod(uFoam, vec2(x * 0.07, s * 0.05 - uTime * 0.09), 1.0).b - 0.5) * wild * 0.85;
  // A bow of water along the foot of each rock, and a dip where a whirlpool turns.
  for (int i = 0; i < 14; i++) {
    vec4 t = uThings[i];
    if (t.w < 0.5) continue;
    vec2 d = vec2(a.x + x - t.x, s - uS - t.y);
    if (t.w > 1.5) y -= 0.75 * exp(-dot(d, d) * 0.42);
    else y += 0.16 * exp(-dot(d + vec2(0.0, t.z), d + vec2(0.0, t.z)) * 1.6 / t.z);
  }
  vA = a; vB = b; vRiver = vec2(x, s);
  vAt = vec3(a.x + x, y, uS - s);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`;

export const riverFrag = /* glsl */ `
#define MIRROR
precision highp float;
precision highp sampler2D;
varying vec3 vAt; varying vec2 vRiver; varying vec4 vA, vB; varying float vSlope;
uniform float uTime, uHeight;
uniform vec4 uThings[14];
uniform vec4 uKeel;     // the boat: x, height over the water, sideways speed, speed
${riverGlsl}
${waterGlsl}
vec4 whole(vec3 c, float a) { return any(isnan(c)) || any(isinf(c)) ? vec4(0.0, 0.0, 0.0, a) : vec4(clamp(c, 0.0, 200.0), a); }
void main() {
  float x = vRiver.x, s = vRiver.y, w = vA.y, falls = smoothstep(0.25, 1.1, -vSlope);
  float edge = w - abs(x), isle = vB.y > 0.1 ? abs(x - vB.x) - vB.y : 9.0;
  float shore = min(edge, isle), flow = 3.6 + vB.z * 3.0;
  vec3 up = normalize(vec3(0.0, 1.0, vSlope)), along = normalize(vec3(0.0, vSlope, -1.0));
  // The current is slower at the edges, which draws the ripples out into curves.
  vec2 p = vec2(x, s - uTime * flow);
  float drag = smoothstep(2.4, 0.0, shore);
  p.y += drag * 1.4 * sin(s * 0.35 + x);
  vec2 q = p;
  float swirl = 0.0, eye = 0.0, ring = 0.0;
  vec2 here = vec2(vAt.x, s - uS);
  for (int i = 0; i < 14; i++) {
    vec4 t = uThings[i];
    if (t.w < 0.5) continue;
    vec2 d = here - t.xy;
    float l = length(d);
    if (t.w > 1.5) {
      float k = smoothstep(4.6, 0.4, l), turn = k * (7.0 / (l + 0.9)) + uTime * 2.4 * k;
      mat2 m = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
      p = mix(p, m * d + t.xy, step(0.001, k));
      float arm = sin(atan(d.y, d.x) * 2.0 + l * 2.3 + uTime * 3.4);
      swirl = max(swirl, k * (0.34 + 0.34 * arm) * smoothstep(0.1, 0.9, l));
      eye = max(eye, exp(-l * l * 0.9));
      up = normalize(up + vec3(d.x, 0.0, -d.y) * 0.40 * exp(-l * l * 0.40));
    } else {
      // Foam piles up in front and trails off behind.
      float r = t.z, lee = d.y > 0.0 ? exp(-d.y * 0.42) * smoothstep(r * 1.15 + d.y * 0.16, r * 0.4, abs(d.x)) : 0.0;
      ring = max(ring, max(smoothstep(r + 0.55, r + 0.02, l) * 0.62, lee * 0.52));
    }
  }
  float rough = 0.52 + 0.75 * vB.z + falls * 1.2 + swirl * 0.5;
  float shallow = smoothstep(1.9, -0.1, shore);
  vec3 body = mix(vec3(0.012, 0.040, 0.034), vec3(0.105, 0.085, 0.040), shallow * 0.75) * (1.0 - eye * 0.7);
  vec3 n, col = shadeWater(Water(vAt, up, vec3(1.0, 0.0, 0.0), along, p, rough, body, mix(vec3(0.012, 0.060, 0.050), vec3(0.04, 0.14, 0.10), uLight),
    (1.0 - smoothstep(0.10, 0.9, abs(vA.z - uL - uHeight))) * (1.0 - falls)), n);

  float patchy = texture2D(uFoam, vec2(x * 0.05, (s - uTime * flow) * 0.022)).b;
  float cover = smoothstep(0.42, 0.0, shore + (texture2D(uFoam, p * 0.16).b - 0.5) * 0.7) * 0.52;
  cover += vB.z * (0.16 + 0.46 * patchy) + falls * 0.62 + swirl + ring;
  // Old foam drifts down the middle in strings.
  cover += smoothstep(0.60, 0.80, patchy) * 0.16;
  // The wake: two lines that spread behind the boat, and broken water between them.
  vec4 path = riv(s, 2);
  float age = uS - s;
  if (path.y > 0.01 && age > -0.4) {
    float d = abs(x - path.x), open_ = 0.20 + max(age, 0.0) * 0.20, edge = (d - open_) * (5.5 - min(age, 6.0) * 0.4);
    cover += path.y * exp(-max(age, 0.0) * 0.10) * (0.50 * exp(-edge * edge) + 0.34 * exp(-pow(d / (0.24 + age * 0.05), 2.0)));
  }
  vec2 fp = falls > 0.05 ? vec2(x * 1.5, s * 1.2 - uTime * 4.0) : p * 1.15;
  vec4 foam = foamAt(fp, clamp(cover, 0.0, 0.92), n);
  col = mix(col, foam.rgb * (1.0 - eye * 0.6), foam.a);
  gl_FragColor = whole(airy(col, vAt, cameraPosition, 0.0060), 1.0);
}`;

/* ── Land ──────────────────────────────────────────────────── */

/** `side` is -1 or 1 for the banks and 0 for the island, whose x runs across it. */
export const landVert = /* glsl */ `
uniform sampler2D uFoam;
uniform float uRow;
${riverGlsl}
${groundGlsl}
${softVert}
varying vec3 vAt, vN; varying vec4 vLand;   // height over water, metres from the edge, gorge, place
vec3 land(float s, float side, float d) {
  vec4 a = riv(s, 0), b = riv(s, 1);
  if (side == 0.0) {
    float in_ = b.y - abs(d) * (b.y + 0.9), n = textureLod(uFoam, vec2(s * 0.05, d * 0.12), 1.0).b - 0.5;
    float h = in_ < 0.0 ? in_ * 0.7 : 0.05 + in_ * 0.26 + n * min(in_, 1.6) * 0.8;
    return vec3(a.x + b.x + d * (b.y + 0.9), a.z - uL + (b.y < 0.06 ? -4.0 : h), uS - s);
  }
  return vec3(a.x + side * (a.y + d), a.z - uL + ground(s, side, d, a.w, a.z), uS - s);
}
void main() {
  float s = uRow + position.y, side = position.z, d = position.x, e = side == 0.0 ? 0.06 : 0.12 + abs(d) * 0.05;
  vAt = land(s, side, d);
  vec3 ds = land(s + 0.45, side, d) - land(s - 0.45, side, d), dd = land(s, side, d + e) - land(s, side, d - e);
  vN = normalize(cross(ds, dd));
  if (vN.y < 0.0) vN = -vN;
  soften(vAt, vN);
  vec4 a = riv(s, 0), b = riv(s, 1);
  vLand = vec4(vAt.y - a.z + uL, side == 0.0 ? b.y - abs(d) * (b.y + 0.9) : d, side == 0.0 ? 0.0 : a.w, s);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`;

const rockGlsl = /* glsl */ `
/** Weathered stone: layers, cracks, lichen, and moss where it lies flat. p is in metres. */
vec3 stone(vec3 p, inout vec3 n, float moss, out float gloss) {
  vec3 b = pow(abs(n), vec3(3.0)); b /= b.x + b.y + b.z;
  vec4 a = texture2D(uFoam, p.zy * 0.11) * b.x + texture2D(uFoam, p.xz * 0.11) * b.y + texture2D(uFoam, p.xy * 0.11) * b.z;
  vec4 f = texture2D(uFoam, p.zy * 0.47 + 0.3) * b.x + texture2D(uFoam, p.xz * 0.47 + 0.3) * b.y + texture2D(uFoam, p.xy * 0.47 + 0.3) * b.z;
  float layer = sin(p.y * 5.5 + a.b * 7.0) * 0.5 + 0.5, high = a.a * 0.55 + f.a * 0.30 + a.r * 0.22 + layer * 0.10;
  vec3 dx = dFdx(p), dy = dFdy(p);
  n = normalize(n - (dFdx(high) * dx / max(dot(dx, dx), 1e-6) + dFdy(high) * dy / max(dot(dy, dy), 1e-6)) * 0.13);
  vec3 c = mix(vec3(0.070, 0.056, 0.052), vec3(0.235, 0.190, 0.155), clamp(high * 1.15 - 0.15, 0.0, 1.0));
  c = mix(c, vec3(0.29, 0.17, 0.09), 0.35 * smoothstep(0.55, 0.8, a.b));
  c *= 0.55 + 0.6 * smoothstep(0.18, 0.55, f.a);
  float green = smoothstep(0.35, 0.8, n.y + (a.b - 0.5) * 1.3) * moss;
  c = mix(c, mix(vec3(0.028, 0.050, 0.010), vec3(0.085, 0.115, 0.018), f.b), green);
  gloss = 0.20 * (1.0 - green);
  return c;
}`;

export const landFrag = /* glsl */ `
precision highp float;
precision highp sampler2D;
varying vec3 vAt, vN, vAround; varying vec4 vLand, vHaze;
${common}
${rockGlsl}
void main() {
  vec3 n = unit(vN), rn = n;
  float gloss, d = vLand.y, gorge = vLand.z;
  vec3 p = vec3(vAt.x, vAt.y, vLand.w);
  vec3 rock = stone(p, rn, 0.9, gloss);
  vec4 a = texture2D(uFoam, p.xz * 0.09), f = texture2D(uFoam, p.xz * 0.9);
  // Wet sand and pebbles at the edge, then leaf litter, then grass.
  vec3 mud = mix(vec3(0.15, 0.105, 0.068), vec3(0.33, 0.245, 0.165), f.b * 0.6 + a.a * 0.5) * (0.75 + 0.4 * f.r);
  vec3 turf = mix(vec3(0.030, 0.058, 0.014), vec3(0.115, 0.165, 0.036), a.b * 0.8 + f.a * 0.35) * (0.6 + 0.6 * f.r);
  vec3 soil = mix(mud, turf, smoothstep(0.35, 1.3, d + (a.b - 0.5) * 1.6));
  float stony = clamp(gorge * 1.6 - 0.1, 0.0, 1.0) + smoothstep(0.75, 0.55, n.y) * 0.8;
  vec3 c = mix(soil, rock, clamp(stony, 0.0, 1.0));
  n = normalize(mix(n, rn, clamp(stony, 0.25, 1.0)));
  float wet = smoothstep(0.34, 0.03, vLand.x + (a.b - 0.5) * 0.25);
  c *= mix(1.0, 0.42, wet);
  float hollow = mix(1.0, 0.45 + 0.055 * vLand.x, gorge) * (0.55 + 0.45 * smoothstep(-0.2, 0.7, vLand.x));
  gl_FragColor = whole(mix(lit(c, vAt, n, mix(gloss, 0.85, wet), clamp(hollow, 0.35, 1.0), 0.0, vAround, vAround * 1.2), vHaze.rgb, vHaze.a), 1.0);
}`;

/* ── Things in the water ───────────────────────────────────── */

/** Rocks, logs, crocodiles. MATTER picks what they are made of. */
export const thingVert = /* glsl */ `
varying vec3 vAt, vN, vIn; varying float vKind;
uniform float uTime;
attribute vec4 aLook;   // seed, sinking, swimming, unused
varying vec4 vLook;
void main() {
  vec3 p = position;
  #if MATTER == 2
  // The tail and spine sweep from side to side.
  p.z += sin(uTime * 4.2 + aLook.x * 30.0 + p.x * 1.6) * 0.16 * smoothstep(0.6, -2.4, p.x) * aLook.z;
  #endif
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vAt = w.xyz; vIn = position; vLook = aLook;
  vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const thingFrag = /* glsl */ `
precision highp float;
precision highp sampler2D;
varying vec3 vAt, vN, vIn; varying vec4 vLook;
uniform float uHeight;
${common}
${rockGlsl}
void main() {
  vec3 n = unit(vN), c;
  float gloss = 0.3, over = vAt.y - uHeight;
  #if MATTER == 0
  c = stone(vIn * 1.3 + vLook.x * 17.0, n, 0.75, gloss);
  #elif MATTER == 1
  // Bark: long plates with deep cracks. The cut ends show rings.
  vec2 q = vec2(vIn.x * 0.32 + vLook.x * 9.0, atan(vIn.z, vIn.y) * 0.32);
  vec4 a = texture2D(uFoam, q * vec2(0.8, 1.0)), f = texture2D(uFoam, q * vec2(2.2, 4.0));
  float crack = smoothstep(0.25, 0.6, a.a * 0.6 + f.a * 0.5);
  float r = length(vIn.yz), end = step(0.985, abs(vIn.x)) * step(r, 0.31);
  c = mix(vec3(0.030, 0.019, 0.014), vec3(0.165, 0.110, 0.075), crack) * (0.7 + 0.5 * f.r);
  c = mix(c, vec3(0.050, 0.075, 0.016), smoothstep(0.4, 0.9, n.y + a.b - 0.5) * 0.65);
  c = mix(c, vec3(0.38, 0.24, 0.125) * (0.72 + 0.28 * sin(r * 95.0 + a.b * 6.0)), end);
  n = normalize(n + (vec3(a.a, f.a, a.b) - 0.5) * 0.7 * (1.0 - end));
  #else
  // Scales in rows, larger on the back.
  vec2 q = vec2(vIn.x * 7.0, vIn.z * 9.0); q.x += step(1.0, mod(q.y, 2.0)) * 0.5;
  vec2 e = abs(fract(q) - 0.5);
  float gap = smoothstep(0.32, 0.5, max(e.x, e.y)), a = texture2D(uFoam, vIn.xz * 0.5).b;
  c = mix(vec3(0.075, 0.085, 0.035), vec3(0.020, 0.026, 0.014), smoothstep(0.4, 0.62, a + 0.12 * sin(vIn.x * 6.0)));
  c *= 1.0 - gap * 0.55;
  n = normalize(n + vec3(fract(q.x) - 0.5, 0.0, fract(q.y) - 0.5) * 0.55 * (1.0 - gap));
  gloss = 0.7;
  // Amber eyes with a slit.
  float eye = smoothstep(0.075, 0.06, length(vec3(vIn.x - 1.37, vIn.y - 0.205, abs(vIn.z) - 0.175)));
  c = mix(c, mix(vec3(0.75, 0.42, 0.03), vec3(0.01), smoothstep(0.018, 0.010, abs(vIn.x - 1.40))), eye);
  #endif
  float wet = smoothstep(0.42, 0.05, over + (texture2D(uFoam, vAt.xz * 0.2).b - 0.5) * 0.2);
  c *= mix(1.0, 0.45, wet);
  gl_FragColor = whole(haze(lit(c, vAt, n, mix(gloss, 0.95, wet), 0.45 + 0.55 * smoothstep(-0.1, 0.5, over), 0.0, ambient(n), shine(vAt, n)), vAt), 1.0);
}`;

/* ── Plants ────────────────────────────────────────────────── */

/** Bank plants know their place on the river and find the ground themselves. Floating ones are placed by the rules. */
export const plantVert = /* glsl */ `
attribute vec3 aSkin; attribute vec2 aUv;
uniform sampler2D uFoam;
uniform float uTime, uLift;
#ifdef BANK
attribute vec4 aSlot;   // place, side (0 is the island), distance from the edge, seed
${riverGlsl}
${groundGlsl}
#endif
${softVert}
varying vec3 vAt, vN, vSkin; varying vec2 vPetal; varying float vHollow, vSeed;
mat3 turn(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
void main() {
  vPetal = aUv; vSkin = aSkin;
  vec3 p = position, n = normal;
  #ifdef BANK
  float seed = aSlot.w, size = 0.75 + 0.55 * fract(seed * 7.31);
  vec4 a = riv(aSlot.x, 0), b = riv(aSlot.x, 1);
  #ifdef FACING
  // Flowers look out over the water, up and towards whoever sails past.
  float t = 0.62 + 0.4 * fract(seed * 3.7), c = cos(t), s = sin(t);
  mat3 tip = mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
  tip = turn(-aSlot.y * 0.55 + (fract(seed * 5.1) - 0.5) * 0.8) * tip;
  #else
  mat3 tip = turn(seed * 6.2832);
  #endif
  p = tip * p * size; n = tip * n;
  vec3 at;
  float keep;
  if (aSlot.y == 0.0) {
    keep = smoothstep(1.3, 2.4, b.y);
    float in_ = b.y * (1.0 - abs(aSlot.z));
    at = vec3(a.x + b.x + aSlot.z * b.y, a.z - uL + 0.02 + in_ * 0.26, uS - aSlot.x);
  } else {
    keep = 1.0 - smoothstep(0.15, 0.5, a.w);
    at = vec3(a.x + aSlot.y * (a.y + aSlot.z), a.z - uL + ground(aSlot.x, aSlot.y, aSlot.z, a.w, a.z), uS - aSlot.x);
  }
  float sway = (sin(uTime * 1.1 + aSlot.x * 0.3) * 0.6 + sin(uTime * 2.7 + seed * 40.0) * 0.4) * 0.030;
  p.x += sway * p.y * (1.0 + p.y * 0.12);
  p = p * keep + at + vec3(0.0, uLift * size * keep, 0.0);
  vHollow = smoothstep(-0.1, 1.0, position.y + uLift);
  vSeed = seed;
  #else
  vec4 w = instanceMatrix * vec4(p, 1.0);
  p = w.xyz; n = mat3(instanceMatrix) * n;
  vHollow = 1.0; vSeed = 0.5;
  #endif
  vAt = p; vN = normalize(n);
  soften(p, vN);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

export const plantFrag = /* glsl */ `
precision highp float;
precision highp sampler2D;
varying vec3 vAt, vN, vSkin; varying vec2 vPetal; varying float vHollow, vSeed;
varying vec3 vAround; varying vec4 vHaze;
uniform float uVary, uGlow;
${common}
${petalGlsl}
void main() {
  vec3 n = unit(vN), view = normalize(cameraPosition - vAt);
  if (dot(n, view) < 0.0) n = -n;
  float u = vPetal.x, v = vPetal.y;
  Petal m;
  if (vSkin.x > 15.5) {                         // lily pads
    float ang = u * 3.0, rib = smoothstep(0.10, 0.0, abs(fract(ang * 2.2) - 0.5)) * smoothstep(0.1, 0.5, v);
    m = Petal(mix(vec3(0.045, 0.115, 0.030), vec3(0.105, 0.165, 0.035), fn(vAt.xz * 5.0)) * (1.0 + rib * 0.35), 0.2, 0.75, 0.0);
    m.colour = mix(m.colour, vec3(0.20, 0.055, 0.035), smoothstep(0.86, 1.0, v));
  } else if (vSkin.x > 14.5) {                  // palm bark
    float ring = smoothstep(0.35, 0.5, abs(fract(v * 26.0) - 0.5));
    m = Petal(mix(vec3(0.17, 0.125, 0.09), vec3(0.075, 0.052, 0.038), ring) * (0.7 + 0.5 * fn(vec2(u * 8.0, v * 90.0))), 0.0, 0.15, 0.0);
  } else if (vSkin.x > 13.5) {                  // fronds, cut into leaflets that slant to the tip
    float au = abs(u), comb = abs(fract((v * 26.0 - au * 2.6) + vSkin.y) - 0.5);
    if (au > 0.09 && comb > 0.40 - au * au * 0.24) discard;
    m = Petal(mix(vec3(0.018, 0.058, 0.012), vec3(0.085, 0.150, 0.026), fn(vec2(v * 7.0, u * 2.0 + vSeed * 9.0)) * 0.6 + v * 0.3), 0.62, 0.45, 0.0);
    m.colour = mix(m.colour, vec3(0.24, 0.17, 0.06), smoothstep(0.90, 1.0, v) * 0.7 + (1.0 - smoothstep(0.0, 0.09, au)) * 0.4);
  } else {
    m = petalAt(vSkin.x, vSkin.y, vec2(clamp(vPetal.x, -1.0, 1.0), clamp(vPetal.y, 0.0, 1.0)), uVary);
    if (vSkin.x > 11.5 && vSkin.x < 12.5) m.colour *= 0.85 + 0.6 * vSeed;
  }
  float hollow = mix(0.30, 1.0, vHollow) * mix(0.75, 1.0, vSkin.z);
  vec3 col = lit(m.colour, vAt, n, m.gloss * 0.8, hollow, m.thin, vAround, vAround);
  // Flowers worth picking up are lifted a little out of the shade.
  col += m.colour * uGlow * mix(0.62, 0.85, uLight);
  gl_FragColor = whole(mix(col, vHaze.rgb, vHaze.a), 1.0);
}`;

/* ── Spray ─────────────────────────────────────────────────── */

export const splashVert = /* glsl */ `
attribute vec4 aMove;    // velocity, moment of birth
attribute vec4 aKind;    // colour, size (above 1 is mist)
uniform float uTime, uS, uL, uTall;
varying vec4 vKind; varying float vLife; varying vec3 vAt;
void main() {
  float age = uTime - aMove.w, mist = step(1.0, aKind.w), life = age / mix(0.95, 2.6, mist);
  vec3 p = vec3(position.x, position.y - uL, uS - position.z) + aMove.xyz * age * mix(1.0, 1.0 / (1.0 + age * 0.8), mist);
  p.y -= mix(5.2, -0.10, mist) * age * age;
  vKind = aKind; vLife = life; vAt = p;
  vec4 e = viewMatrix * vec4(p, 1.0);
  gl_Position = life > 0.0 && life < 1.0 ? projectionMatrix * e : vec4(0.0, 0.0, 9.0, 1.0);
  gl_PointSize = min(uTall * mix(aKind.w * (1.0 - life * 0.5), (aKind.w - 1.0) * (0.4 + life * 1.3), mist) / max(-e.z, 0.4), 420.0);
}`;
export const splashFrag = /* glsl */ `
precision highp float;
precision highp sampler2D;
varying vec4 vKind; varying float vLife; varying vec3 vAt;
${common}
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float r = length(q), mist = step(1.0, vKind.w);
  vec3 light = ambient(vec3(0.0, 0.6, 0.6)) * 0.9 + SUNLIGHT * 0.20;
  light = mix(light, vec3(dot(light, vec3(0.3, 0.5, 0.2))), 0.4);
  float a = mix(smoothstep(0.5, 0.25, r), smoothstep(0.5, 0.0, r) * 0.16 * smoothstep(0.0, 0.2, vLife), mist) * (1.0 - vLife);
  gl_FragColor = whole(haze(vKind.rgb * light, vAt), a);
}`;
