import { paletteGlsl } from "@/lib/palette";
import { skyGlsl } from "@/components/real/sky";
import { waterGlsl } from "@/components/real/water";
import { swellGlsl } from "./swell";

/** Points along the wave's cross-section and moments in its life, as stored in the texture made by scene.ts. */
export const PROFILE = 128;
export const MOMENTS = 48;

const head = /* glsl */ `
uniform float uTime;
varying vec3 vAt; varying vec3 vN; varying vec3 vAlong; varying vec4 vWave;
${swellGlsl}`;

export const seaVert = /* glsl */ `
${head}
void main() {
  vec3 p = position;
  float calm = exp(-max(0.0, -p.z - 12.0) * 0.012);
  p.y = swell(p.xz, uTime) * calm;
  float e = 0.08;
  float hx = (swell(p.xz + vec2(e, 0.0), uTime) * calm - p.y) / e, hz = (swell(p.xz + vec2(0.0, e), uTime) * calm - p.y) / e;
  vN = normalize(vec3(-hx, 1.0, -hz));
  vAlong = vec3(0.0, 0.0, 1.0);
  vWave = vec4(0.0);
  vAt = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

/** The shape of the great wave, for the sheet of water and for the spray that leaves it. */
const shapeGlsl = /* glsl */ `
uniform sampler2D uShape;
uniform float uHigh, uFront, uAge;
// Slow unevenness: no two parts of a real wave are at the same moment.
float ageAt(float x) {
  return clamp(uAge * 1.42 - 0.20 - (0.5 - x * 0.030) * 0.24 + sin(x * 0.43 + 1.0) * 0.035 + sin(x * 1.07) * 0.014, 0.0, 1.0);
}
vec3 shape(float x, float row, float age, out float arc) {
  vec4 s = textureLod(uShape, vec2(row * ${((PROFILE - 1) / PROFILE).toFixed(6)} + ${(0.5 / PROFILE).toFixed(6)}, age * ${((MOMENTS - 1) / MOMENTS).toFixed(6)} + ${(0.5 / MOMENTS).toFixed(6)}), 0.0);
  float high = uHigh * (0.80 + 0.20 * cos((x - 1.5) * 0.13)) * (1.0 + 0.035 * sin(x * 0.83 + uTime * 0.35) + 0.018 * sin(x * 2.1 - uTime * 0.5));
  arc = s.z * high;
  float lump = (sin(x * 1.9 + arc * 1.3 - uTime * 1.1) + sin(x * 3.7 - arc * 2.1 - uTime * 1.7) * 0.5) * 0.018 * high * smoothstep(0.1, 0.5, s.y);
  float z = uFront + s.x * high * 0.95 + lump + sin(x * 0.22) * 0.9 - min(x * x * 0.006, 3.0);
  float finger = exp(-pow((row - 0.63) * 13.0, 2.0)) * smoothstep(0.35, 0.8, age);
  float rag = sin(x * 2.7 + uTime * 0.8) * 0.5 + sin(x * 5.9 - uTime * 1.3) * 0.32 + sin(x * 11.3 + uTime * 2.1) * 0.18;
  z += finger * rag * 0.055 * high;
  return vec3(x + sin(s.y * 3.0 + x) * 0.04 * high, s.y * high + lump * 0.4 + finger * rag * 0.045 * high, z);
}`;

export const waveVert = /* glsl */ `
${head}
${shapeGlsl}
void main() {
  float row = position.y, x = position.x, arc, none, age = ageAt(x);
  float d = 1.0 / ${(PROFILE - 1).toFixed(1)};
  vec3 p = shape(x, row, age, arc);
  vec3 a = shape(x, max(row - d, 0.0), age, none), b = shape(x, min(row + d, 1.0), age, none);
  vec3 s = shape(x + 0.12, row, ageAt(x + 0.12), none), q = shape(x - 0.12, row, ageAt(x - 0.12), none);
  vAlong = normalize(b - a);
  vN = normalize(cross(b - a, s - q));
  // The front edge dives under the open sea, so the two sheets meet in one clean line.
  p.y += swell(p.xz, uTime) * (1.0 - smoothstep(0.0, 1.2, p.y)) - 0.03 - 0.5 * (1.0 - smoothstep(0.0, 0.05, row));
  vWave = vec4(p.y / max(uHigh, 0.01), row, age, arc);
  vAt = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const colours = /* glsl */ `
#define BODY mix(vec3(0.020, 0.060, 0.085), vec3(0.040, 0.185, 0.200), uLight)
#define GLOW mix(vec3(0.010, 0.050, 0.075), vec3(0.055, 0.170, 0.120), uLight)`;

export const seaFrag = /* glsl */ `
#define MIRROR
precision highp float;
varying vec3 vAt; varying vec3 vN; varying vec3 vAlong; varying vec4 vWave;
uniform float uTime, uHigh, uFront, uAge;
uniform vec4 uBoat;
${waterGlsl}
${colours}
void main() {
  float far = length(cameraPosition - vAt);
  Water w;
  w.at = vAt; w.normal = normalize(vN); w.across = vec3(1.0, 0.0, 0.0); w.along = vec3(0.0, 0.0, 1.0);
  w.p = vAt.xz * 0.62 + vec2(uTime * 0.05, uTime * 0.16);
  // Gusts: patches of rougher water that wander over the surface.
  float gust = texture2D(uFoam, vAt.xz * 0.011 + uTime * 0.004).b;
  w.rough = mix(0.72, 1.30, smoothstep(0.35, 0.65, gust)) * (1.0 + 0.4 * smoothstep(1.0, 4.0, uHigh));
  w.body = BODY; w.glow = GLOW * (0.25 + smoothstep(-0.1, 0.5, vAt.y) * 0.9);
  w.mirror = 1.0 - smoothstep(26.0, 60.0, far);

  // The hull presses the water down and sends out rings.
  vec2 d = vAt.xz - uBoat.xz;
  float r = length(d * vec2(0.8, 1.0)), ring = exp(-r * 0.95) * smoothstep(0.35, 0.8, r);
  float push = cos(r * 9.0 - uTime * 4.2) * ring * 0.26;
  w.normal = normalize(w.normal - vec3(d.x, 0.0, d.y) / max(r, 0.1) * push);
  vec3 n;
  vec3 col = shadeWater(w, n);
  col *= 1.0 - 0.55 * exp(-pow(r * 1.35, 4.0));

  // Old foam drawn out in lines, fresh foam on the crests, and a churned strip where the wave comes in.
  float strip = texture2D(uFoam, vec2(vAt.x * 0.035, vAt.z * 0.012 + uTime * 0.006)).b;
  float cover = smoothstep(0.52, 0.80, strip) * 0.34 + smoothstep(0.16, 0.55, vAt.y) * 0.40;
  float in_ = smoothstep(uHigh * 2.9 + 2.0, uHigh * 1.5, vAt.z - uFront) * smoothstep(1.5, 4.5, uHigh);
  cover += in_ * (0.12 + 0.24 * smoothstep(0.5, 1.0, uAge)) * (0.6 + strip);
  cover += exp(-pow((r - 0.62) * 7.0, 2.0)) * 0.42;
  vec4 f = foamAt(vAt.xz + vec2(uTime * 0.10, uTime * 0.22), clamp(cover, 0.0, 0.80), n);
  col = mix(col, f.rgb, f.a * (1.0 - smoothstep(18.0, 90.0, far)));
  gl_FragColor = vec4(airy(col, vAt, cameraPosition, 0.0046), 1.0);
}`;

export const waveFrag = /* glsl */ `
precision highp float;
varying vec3 vAt; varying vec3 vN; varying vec3 vAlong; varying vec4 vWave;
uniform float uTime, uHigh, uClip;
${waterGlsl}
${colours}
void main() {
  if (vAt.y < uClip) discard;
  float up = vWave.x, row = vWave.y, age = vWave.z, arc = vWave.w;
  vec3 view = normalize(cameraPosition - vAt), sun = SUN;
  Water w;
  w.at = vAt; w.normal = normalize(vN);
  if (dot(w.normal, view) < 0.0) w.normal = -w.normal;
  w.along = normalize(vAlong); w.across = normalize(cross(w.along, w.normal));
  // Water climbs the face: everything on it is carried up and stretched as it goes.
  float climb = uTime * 0.85;
  float speed = mix(1.0, 0.58, smoothstep(0.2, 0.9, up));
  vec2 p = vec2(vAt.x, arc * speed - climb);
  w.p = p * vec2(1.05, 0.55);
  w.rough = mix(1.35, 0.85, smoothstep(0.2, 0.8, up));
  float lip = smoothstep(0.50, 0.74, row) * (1.0 - smoothstep(0.80, 0.98, row));
  // How much water the light has to cross. Thin at the crest and where the lip is thrown.
  float thick = mix(3.6, 0.16, smoothstep(0.10, 1.02, up)) * (1.0 - 0.45 * lip * age) + 0.05;
  float veins = texture2D(uFoam, vec2(p.x * 0.34, p.y * 0.07)).b * 0.7 + texture2D(uFoam, vec2(p.x * 0.9, p.y * 0.12) + 0.4).a * 0.5;
  thick *= 0.62 + veins * 0.75;
  w.body = BODY * 1.15;
  w.glow = vec3(0.0);
  w.mirror = 0.0;
  vec3 n;
  vec3 col = shadeWater(w, n);
  // Light from behind, filtered by the water: red goes first, then blue.
  vec3 left = exp(-mix(vec3(1.9, 0.56, 0.60), vec3(2.3, 0.44, 0.62), uLight) * thick);
  float aim = 0.30 + 0.70 * pow(max(dot(-view, sun), 0.0), 5.0);
  vec3 behind = SUNLIGHT * mix(vec3(0.30, 0.62, 1.35), vec3(0.72, 0.95, 0.88), uLight);
  col += behind * left * aim * mix(0.44, 0.50, uLight) * (0.75 + 0.5 * dot(n, w.normal) * veins);

  // Foam. Long torn streaks on the face, a ragged crest, and white water at the foot.
  float streak = texture2D(uFoam, vec2(p.x * 0.16, p.y * 0.030)).b;
  float torn = texture2D(uFoam, vec2(p.x * 0.10 + 0.3, p.y * 0.05)).a;
  float face = smoothstep(0.50, 0.80, streak) * smoothstep(0.06, 0.45, up) * 0.52;
  float crest = smoothstep(0.80, 1.03, up + (torn - 0.5) * 0.26) * (0.34 + 0.46 * smoothstep(0.15, 0.6, age));
  float tip = exp(-pow((row - 0.640) * 17.0, 2.0)) * smoothstep(0.32, 0.7, age) * (0.30 + 0.85 * torn);
  float foot = smoothstep(0.24, 0.0, up) * (1.0 - smoothstep(0.35, 0.5, row)) * (0.12 + 0.44 * smoothstep(0.45, 0.9, age)) * (0.45 + 1.1 * texture2D(uFoam, vec2(vAt.x * 0.035, vAt.z * 0.012 + uTime * 0.006)).b);
  float cover = clamp(max(max(face, crest), max(tip, foot)), 0.0, 1.0);
  vec4 f = foamAt(vec2(p.x, p.y * 0.42), cover, n);
  // Foam at the crest is lit from behind too.
  f.rgb += SUNLIGHT * 0.16 * smoothstep(0.7, 1.05, up) * aim;
  col = mix(col, f.rgb, f.a);
  gl_FragColor = vec4(airy(col, vAt, cameraPosition, 0.0060), 1.0);
}`;

/** Drops and mist torn off the lip. aSeed.w above 0.86 is a cloud of mist, the rest are drops. */
export const sprayVert = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime, uTall;
varying float vA, vMist, vSeed; varying vec3 vAt;
${shapeGlsl}
void main() {
  float mist = step(0.84, aSeed.w);
  float x = (aSeed.x - 0.5) * 34.0;
  float rate = mix(0.42 + aSeed.y * 0.5, 0.16 + aSeed.y * 0.12, mist);
  float life = fract(uTime * rate + aSeed.z), born = floor(uTime * rate + aSeed.z);
  x += sin(born * 12.9 + aSeed.x * 78.0) * 2.0;
  float age = ageAt(x), arc;
  // Most leave the tip of the lip, some rise where it lands.
  float low = step(0.72, fract(aSeed.y * 7.3)) * smoothstep(0.72, 0.95, age);
  vec3 p = shape(x, mix(0.63 + aSeed.z * 0.10, 0.10 + aSeed.x * 0.08, low), age, arc);
  float t = life * mix(1.5, 3.0, mist), kick = 0.4 + aSeed.y;
  p += vec3((aSeed.z - 0.5) * 1.2, mix(1.1, 2.9, low) * kick, mix(0.9 - 2.2 * aSeed.x, 1.6, low)) * t;
  p.y -= mix(2.5, 0.42, mist) * t * t;
  // An offshore wind carries the fine spray back over the crest.
  p.z -= t * t * mix(0.35, 0.7, mist);
  vMist = mist; vSeed = aSeed.x * 40.0 + born;
  vA = smoothstep(0.0, 0.10, life) * (1.0 - life) * smoothstep(0.30, 0.75, age) * smoothstep(1.5, 4.0, uHigh);
  vAt = p;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = mix(0.010 + pow(aSeed.y, 6.0) * 0.055, 0.45 + life * 1.5, mist);
  gl_PointSize = clamp(size * uTall / -mv.z, 1.0, 360.0);
}`;

export const sprayFrag = /* glsl */ `
precision highp float;
varying float vA, vMist, vSeed; varying vec3 vAt;
uniform float uClip;
uniform sampler2D uFoam;
${skyGlsl}
void main() {
  if (vAt.y < uClip) discard;
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d);
  float cloud = smoothstep(0.5, 0.05, r) * smoothstep(0.38, 0.72, texture2D(uFoam, gl_PointCoord * 0.22 + vSeed).b * 0.65 + texture2D(uFoam, gl_PointCoord * 0.4 + vSeed).a * 0.4);
  float a = mix((1.0 - smoothstep(0.25, 0.5, r)) * 0.85, cloud * 0.17, vMist) * vA;
  vec3 v = normalize(vAt - cameraPosition);
  // Water in the air glows when the sun is behind it.
  vec3 col = ambient(vec3(0.0, 1.0, 0.0)) * 0.9 + SUNLIGHT * (0.16 + 0.75 * pow(max(dot(v, SUN), 0.0), 7.0));
  col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(1.06, 1.0, 0.96), 0.5 * vMist);
  gl_FragColor = vec4(col, a * mix(1.0, 0.7, vMist));
}`;

/** The wave arrives: foam runs over the glass, then the page is under water. Runs after the lens. */
export const washGlsl = /* glsl */ `
uniform float uWash, uLight;
uniform sampler2D uFoam;
${paletteGlsl}
vec3 after(vec3 col, vec2 uv) {
  if (uWash <= 0.001) return col;
  vec2 p = uv * vec2(uRes.x / uRes.y, 1.0);
  float n = texture2D(uFoam, p * vec2(0.42, 0.30) + vec2(0.0, uWash * 0.42 + uTime * 0.03)).b;
  float line = 1.0 - uv.y + (n - 0.5) * 0.85 + sin(p.x * 2.4) * 0.06;
  float front = uWash * 2.3, on = front - line;
  float lace = texture2D(uFoam, p * 0.62 + vec2(n * 0.16, uWash * 0.55 + uTime * 0.05)).r;
  float fine = texture2D(uFoam, p * 1.3 + vec2(0.0, uWash * 1.1)).r;
  // Ends in exactly the colour the next section begins with.
  vec3 under = mix(mix(n_deep, n_teal, 0.62), mix(d_deep, vec3(0.62, 0.76, 0.62), 0.62), uLight);
  float body = smoothstep(0.10, 0.42, on);
  float cover = smoothstep(0.0, 0.10, on) * (1.0 - smoothstep(0.22, 0.95, on));
  float k = smoothstep(1.0 - cover * 1.12, 1.24 - cover * 1.12, lace);
  vec3 white = mix(vec3(0.80, 0.74, 0.74), vec3(0.95, 0.97, 0.92), uLight) * (0.80 + 0.22 * lace + 0.05 * fine);
  col = mix(col, under * (0.92 + 0.16 * lace * (1.0 - smoothstep(0.7, 1.0, uWash))), max(body, smoothstep(0.92, 1.0, uWash)));
  return mix(col, white, k * (1.0 - smoothstep(0.86, 1.0, uWash)));
}`;
