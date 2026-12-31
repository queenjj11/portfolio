import { paletteGlsl } from "@/lib/palette";

export const quadVert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Height-field water. r = height now, g = height one step ago. */
export const rippleFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform float uAspect;
uniform vec4 uStroke;   // pointer segment: from.xy, to.xy
uniform float uForce;
uniform vec3 uDrop;     // xy, strength

float segment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * t);
}

void main() {
  vec2 c = texture2D(uPrev, vUv).rg;
  float around =
    texture2D(uPrev, vUv + vec2(uTexel.x, 0.0)).r +
    texture2D(uPrev, vUv - vec2(uTexel.x, 0.0)).r +
    texture2D(uPrev, vUv + vec2(0.0, uTexel.y)).r +
    texture2D(uPrev, vUv - vec2(0.0, uTexel.y)).r;
  float h = (around * 0.5 - c.g) * 0.984;

  vec2 k = vec2(uAspect, 1.0);
  float d = segment(vUv * k, uStroke.xy * k, uStroke.zw * k);
  h -= uForce * exp(-d * d * 900.0);
  float r = length((vUv - uDrop.xy) * k);
  h -= uDrop.z * exp(-r * r * 500.0);

  gl_FragColor = vec4(clamp(h, -1.5, 1.5), c.r, 0.0, 1.0);
}`;

/** The sheet at the bottom of the tray, seen through the developer. */
export const trayFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uWater;
uniform sampler2D uSheet;  // r = picture, g = source code
uniform vec2 uTexel;
uniform float uAspect;
uniform float uTime;
uniform float uLamp;       // safelight warming up
uniform float uDevelop;    // 0 blank, 1 developed
uniform float uOver;       // left in too long: everything goes dark
uniform float uRoomLight;  // tubes on
uniform vec2 uBeam;
uniform float uBeamOn;
uniform float uMenu;       // height of the menu, where the light goes out so its words stay readable
${paletteGlsl}

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
  return v;
}
vec3 safelight(float l) {
  // Plum shadows, a persimmon rim, then wasabi where the lamp is strongest.
  vec3 c = mix(n_deep * 0.9, vec3(0.93, 0.36, 0.14), smoothstep(0.02, 0.30, l));
  c = mix(c, n_wasabi, smoothstep(0.30, 0.52, l));
  return mix(c, vec3(0.93, 0.96, 0.66), smoothstep(0.56, 1.05, l));
}

void main() {
  vec2 p = vUv * vec2(uAspect, 1.0);

  // Slow swell of a tray being rocked, plus the simulated ripples.
  float h  = texture2D(uWater, vUv).r;
  float hx = texture2D(uWater, vUv + vec2(uTexel.x, 0.0)).r - texture2D(uWater, vUv - vec2(uTexel.x, 0.0)).r;
  float hy = texture2D(uWater, vUv + vec2(0.0, uTexel.y)).r - texture2D(uWater, vUv - vec2(0.0, uTexel.y)).r;
  vec2 swell = vec2(
    noise(p * 2.3 + vec2(uTime * 0.22, 0.0)) - 0.5,
    noise(p * 2.3 + vec2(9.0, uTime * 0.19)) - 0.5);
  vec2 slope = vec2(hx, hy) + swell * 0.055;

  vec2 uv = vUv - slope * 0.085;
  vec2 sheet = texture2D(uSheet, uv).rg;

  // Silver comes up unevenly: shadows first, in patches.
  float patchy = fbm(p * 2.6 + 3.0) * 0.75 + hash(floor(gl_FragCoord.xy * 0.5)) * 0.2;
  float up = smoothstep(patchy, patchy + 0.42, uDevelop * 1.45);
  float ink = sheet.r * up;
  float over = smoothstep(patchy * 0.7, patchy * 0.7 + 0.3, uOver);

  // Lamp above the tray, falling off towards the edges.
  float fall = 1.0 - smoothstep(0.1, 1.15, length((vUv - vec2(0.5, 0.72)) * vec2(uAspect * 0.62, 1.0)));
  float paper = mix(0.24, 0.74, fall) + (fbm(p * 5.0) - 0.5) * 0.07;
  float focus = (texture2D(uWater, vUv + uTexel * 2.0).r + texture2D(uWater, vUv - uTexel * 2.0).r - 2.0 * h);
  paper += clamp(focus * 1.5, -0.12, 0.35);
  float lum = mix(paper, 0.015, ink * 0.97);

  float grain = hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5;
  vec3 col = safelight(lum * uLamp + grain * 0.045 * uLamp);
  vec3 white = mix(d_paper, vec3(0.945, 0.955, 0.83), clamp(lum * 0.7 + 0.42 - ink * 0.45, 0.0, 1.0));
  white = mix(white, d_salmon, (1.0 - fall) * (1.0 - ink) * 0.75);
  col = mix(col, white + grain * 0.03, uRoomLight);

  // The white light. Under it the print turns negative and shows its source.
  float d = length((vUv - uBeam) * vec2(uAspect, 1.0)) + (hx + hy) * 0.12;
  float clear = 1.0 - smoothstep(1.0 - uMenu * 1.5, 1.0 - uMenu * 0.8, vUv.y);
  float beam = (1.0 - smoothstep(0.13, 0.185, d)) * uBeamOn * uLamp * clear;
  float rim = smoothstep(0.115, 0.165, d) * (1.0 - smoothstep(0.165, 0.2, d)) * uBeamOn * uLamp * clear;
  vec3 neg = mix(n_deep * 0.8, vec3(1.0, 0.985, 0.91), clamp(ink, 0.0, 1.0));
  neg = mix(neg, n_wasabi, sheet.g * (1.0 - ink) * 0.95);
  neg = mix(neg, vec3(0.72, 0.22, 0.04), sheet.g * ink);
  col = mix(col, neg + grain * 0.04, beam);
  col += rim * vec3(0.42, 0.24, 0.10) * (1.0 - uRoomLight);

  // Lamp reflected on the surface.
  vec2 r = (vUv - vec2(0.5, 0.93)) * vec2(uAspect, 1.0) + slope * 2.4;
  float bulb = exp(-dot(r * vec2(2.2, 9.0), r * vec2(2.2, 9.0)) * 3.0);
  float glint = pow(clamp(slope.y * 7.0 + slope.x * 3.0, 0.0, 1.0), 3.0);
  col += (bulb * 0.42 + glint * 0.55) * mix(vec3(0.95, 0.92, 0.55), vec3(0.6, 0.5, 0.4), uRoomLight) * uLamp;

  // Overdeveloped: fade into the colour of the next room.
  vec3 next = mix(n_room, d_room, uRoomLight);
  gl_FragColor = vec4(mix(col, next, over), 1.0);
}`;
