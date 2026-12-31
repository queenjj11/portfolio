import { filmGlsl } from "@/components/real/lens";

/** Colour, thinness and shine of every surface a flower has. `vary` picks a cultivar. */
export const petalGlsl = /* glsl */ `
float fh(vec2 p) { vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
float fn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }
/** Fine lines at every whole number of x, kept from shimmering. */
float vein(float x, float w) { float f = abs(fract(x - 0.5) - 0.5), a = fwidth(x); return (1.0 - smoothstep(w, w + max(a, 0.04) * 1.6, f)) * clamp(0.75 / max(a * 2.0, 0.75), 0.0, 1.0); }

struct Petal { vec3 colour; float thin, gloss, relief; };

Petal petalAt(float skin, float tone, vec2 uv, float vary) {
  float u = uv.x, v = uv.y, au = abs(u);
  Petal p = Petal(vec3(0.5), 0.5, 0.35, 0.0);
  float fine = fn(vec2(u * 34.0, v * 90.0)) * 0.6 + fn(vec2(u * 90.0, v * 240.0)) * 0.4;
  int s = int(skin + 0.5);
  if (s == 0) {                                  // stems and sepals
    p.colour = mix(vec3(0.075, 0.145, 0.030), vec3(0.18, 0.27, 0.065), v * 0.7 + 0.2 * fine);
    p.colour = mix(p.colour, vec3(0.20, 0.08, 0.06), 0.25 * fn(vec2(u * 3.0, v * 14.0)));
    p.thin = 0.12; p.gloss = 0.45; p.relief = fine * 0.3;
  } else if (s == 1) {                           // stargazer lily
    float mid = 1.0 - smoothstep(0.10, 0.86 + 0.08 * fn(vec2(v * 9.0, tone * 9.0)), au + v * v * 0.42);
    vec3 deep = mix(vec3(0.60, 0.018, 0.125), vec3(0.80, 0.23, 0.045), vary);
    vec3 pale = mix(vec3(0.86, 0.72, 0.735), vec3(0.88, 0.62, 0.30), vary);
    p.colour = mix(pale, deep, pow(mid, 1.15) * 0.94);
    float ribs = vein(u * 6.0 * (1.0 - v * 0.25) + fn(vec2(v * 6.0, u * 2.0)) * 0.25, 0.03);
    p.colour *= 1.0 - ribs * 0.13;
    p.colour = mix(p.colour, vec3(0.30, 0.42, 0.09), (1.0 - smoothstep(0.015, 0.11, au)) * (1.0 - smoothstep(0.02, 0.42, v)));
    // Freckles, raised, thickest near the throat.
    vec2 g = vec2(u * 6.5, v * 21.0), i = floor(g), o = vec2(fh(i + tone * 40.0), fh(i + 9.0 + tone * 40.0));
    float d = length((fract(g) - 0.28 - o * 0.44) * vec2(1.0, 1.15)), r = (0.10 + 0.13 * o.x) * step(0.30, o.y) * (1.0 - smoothstep(0.38, 0.62, v)) * smoothstep(0.03, 0.10, v) * (1.0 - smoothstep(0.55, 0.80, au));
    float dot_ = 1.0 - smoothstep(r * 0.65, r + 0.02, d);
    p.colour = mix(p.colour, vec3(0.17, 0.006, 0.030), dot_ * 0.92);
    p.relief = dot_ * 0.9 - ribs * 0.35 + fine * 0.10 - (1.0 - smoothstep(0.0, 0.06, au)) * 0.8;
    p.thin = 0.55 - 0.15 * mid; p.gloss = 0.52;
  } else if (s == 2) {                           // hibiscus
    vec3 rim = vary < 0.5 ? vec3(0.80, 0.105, 0.030) : vary < 1.5 ? vec3(0.86, 0.36, 0.25) : vec3(0.88, 0.50, 0.055);
    vec3 body = vary < 0.5 ? vec3(0.66, 0.020, 0.022) : vary < 1.5 ? vec3(0.78, 0.12, 0.15) : vec3(0.86, 0.30, 0.035);
    vec3 eye = vary < 0.5 ? vec3(0.115, 0.002, 0.012) : vary < 1.5 ? vec3(0.36, 0.006, 0.045) : vec3(0.42, 0.012, 0.030);
    p.colour = mix(body, rim, smoothstep(0.45, 1.0, v + 0.12 * (fn(vec2(u * 5.0, v * 3.0)) - 0.5)));
    // Veins fan out from the throat and fork.
    float w = u * (3.0 + 2.2 * smoothstep(0.1, 0.5, v)) + (fn(vec2(v * 7.0, u * 3.0 + tone * 9.0)) - 0.5) * 0.35;
    float ribs = vein(w, 0.035) + 0.55 * vein(w * 2.0 + 0.5 + sin(v * 9.0) * 0.12, 0.04) * smoothstep(0.35, 0.6, v) + 0.30 * vein(v * 22.0 + au * 7.0 + fn(uv * 9.0), 0.04) * smoothstep(0.3, 0.7, v);
    p.colour = mix(p.colour, p.colour * vec3(0.56, 0.38, 0.42), min(1.0, ribs) * 0.62);
    float star = 1.0 - smoothstep(0.12, 0.36 + 0.10 * exp(-au * 6.0) + 0.06 * fn(vec2(u * 12.0, 2.0)), v);
    p.colour = mix(p.colour, eye, star * 0.96);
    p.relief = -ribs * 0.75 + fine * 0.12; p.thin = 0.72 - star * 0.4; p.gloss = 0.40;
  } else if (s == 3) {                           // calla
    vec3 white = mix(vec3(0.84, 0.815, 0.70), vec3(0.88, 0.87, 0.83), v), plum = mix(vec3(0.21, 0.018, 0.085), vec3(0.055, 0.004, 0.030), v);
    p.colour = mix(white, plum, vary);
    p.colour = mix(p.colour, vec3(0.33, 0.44, 0.12), (1.0 - smoothstep(0.0, 0.50, v)) * 0.8 + 0.5 * smoothstep(0.955, 1.0, v) * (1.0 - smoothstep(0.0, 0.12, au)));
    float ribs = vein(u * 17.0, 0.04) * 0.7;
    p.colour *= 1.0 - ribs * 0.07;
    p.relief = -ribs * 0.35 + fine * 0.08; p.thin = mix(0.42, 0.20, vary); p.gloss = 0.56;
  } else if (s == 4) {                           // lotus
    float blush = smoothstep(0.30, 1.0, v) * 0.75 + 0.35 * smoothstep(0.5, 1.0, au);
    p.colour = mix(vec3(0.87, 0.80, 0.735), mix(vec3(0.80, 0.20, 0.33), vec3(0.86, 0.60, 0.50), vary), clamp(blush, 0.0, 1.0));
    float ribs = vein(u * 7.0 * (1.0 - v * 0.55) + fn(vec2(v * 5.0, u)) * 0.2, 0.03);
    p.colour *= vec3(1.0) - ribs * vec3(0.06, 0.20, 0.15);
    p.relief = -ribs * 0.5 + fine * 0.08; p.thin = 0.66; p.gloss = 0.36;
  } else if (s == 5) {                           // bird of paradise, flames
    float ribs = vein(u * 6.0 + fn(vec2(v * 6.0, tone)) * 0.3, 0.05);
    p.colour = mix(vec3(0.88, 0.30, 0.012), vec3(0.86, 0.155, 0.010), v * 0.7 + ribs * 0.35);
    p.colour = mix(p.colour, vec3(0.80, 0.46, 0.12), (1.0 - smoothstep(0.0, 0.18, v)) * 0.8);
    p.relief = -ribs * 0.6 + fine * 0.12; p.thin = 0.62; p.gloss = 0.46;
  } else if (s == 6) {                           // its blue tongue
    p.colour = mix(vec3(0.055, 0.050, 0.42), vec3(0.020, 0.030, 0.27), fine) * (0.7 + 0.5 * v);
    p.thin = 0.25; p.gloss = 0.60; p.relief = fine * 0.2;
  } else if (s == 7) {                           // its beak
    p.colour = mix(vec3(0.085, 0.15, 0.075), vec3(0.18, 0.055, 0.085), smoothstep(0.25, 0.95, v + 0.15 * fine));
    p.colour = mix(p.colour, vec3(0.72, 0.085, 0.035), smoothstep(0.74, 0.96, au) * 0.92);
    float ribs = vein(u * 8.0, 0.05);
    p.colour *= 1.0 - ribs * 0.16;
    p.relief = -ribs * 0.35 + fine * 0.1; p.thin = 0.10; p.gloss = 0.55;
  } else if (s == 8) {                           // moth orchid
    vec3 base = mix(vec3(0.87, 0.85, 0.83), vec3(0.62, 0.075, 0.33), vary);
    float w = u * (3.6 + 2.0 * v) + (fn(vec2(v * 6.0, u * 4.0 + tone * 7.0)) - 0.5) * 0.7;
    float ribs = vein(w, 0.045) + 0.6 * vein(w * 1.9 + v * 5.0, 0.05) * smoothstep(0.2, 0.5, v) + 0.5 * vein(v * 13.0 + au * 6.0, 0.05) * smoothstep(0.2, 0.5, v);
    p.colour = mix(base, mix(vec3(0.62, 0.17, 0.42), vec3(0.34, 0.012, 0.17), vary), min(1.0, ribs) * mix(0.42, 0.60, vary));
    p.colour = mix(p.colour, mix(vec3(0.72, 0.30, 0.48), vec3(0.86, 0.60, 0.70), vary), (1.0 - smoothstep(0.02, 0.32, v)) * 0.75);
    p.relief = -ribs * 0.35 + fine * 0.10; p.thin = 0.58; p.gloss = 0.40;
  } else if (s == 9) {                           // its lip
    p.colour = mix(vec3(0.86, 0.46, 0.04), vec3(0.50, 0.008, 0.16), smoothstep(0.12, 0.62, v));
    p.colour *= 1.0 - 0.5 * vein(u * 5.0, 0.12) * (1.0 - smoothstep(0.4, 0.8, v));
    p.thin = 0.30; p.gloss = 0.62; p.relief = fine * 0.2;
  } else if (s == 10) {                          // pollen
    p.colour = mix(vec3(0.24, 0.045, 0.012), vec3(0.88, 0.46, 0.035), smoothstep(0.2, 0.8, tone)) * (0.70 + 0.6 * fn(uv * vec2(26.0, 40.0)));
    p.thin = 0.12; p.gloss = 0.05; p.relief = fn(uv * vec2(26.0, 40.0)) * 1.4;
  } else if (s == 11) {                          // filaments, columns, stigmas
    p.colour = tone < 0.37 ? vec3(0.62, 0.72, 0.42) : tone < 0.5 ? vec3(0.66, 0.74, 0.46) : tone < 0.65 ? vec3(0.84, 0.76, 0.78) : tone < 0.76 ? vec3(0.27, 0.035, 0.075) : tone < 0.95 ? mix(vec3(0.58, 0.02, 0.05), vec3(0.86, 0.32, 0.26), v) : vec3(0.52, 0.006, 0.018);
    p.thin = 0.40; p.gloss = 0.55;
  } else if (s == 12) {                          // leaves
    float ribs = vein(u * 9.0 * (1.0 - 0.3 * v), 0.05), rib = 1.0 - smoothstep(0.0, 0.05, au);
    p.colour = mix(vec3(0.016, 0.062, 0.022), vec3(0.055, 0.130, 0.028), fn(uv * vec2(2.0, 5.0) + tone * 9.0) * 0.7 + 0.35 * v);
    p.colour = mix(p.colour, vec3(0.20, 0.28, 0.08), rib * 0.55 + ribs * 0.10);
    // Weathered: a few pale marks and dry tips.
    p.colour = mix(p.colour, vec3(0.20, 0.13, 0.035), smoothstep(0.93, 1.0, v + 0.05 * fine) * 0.8 + 0.5 * smoothstep(0.80, 0.86, fn(uv * vec2(7.0, 19.0) + tone * 31.0)));
    p.relief = rib * -0.9 - ribs * 0.55 + fine * 0.12; p.thin = 0.34; p.gloss = 0.66;
  } else {                                       // spadix and seed heads
    vec2 g = vec2(u * 11.0 + step(1.0, mod(v * 34.0, 2.0)) * 0.5, v * 34.0);
    float d = length(fract(g) - 0.5), knob = 1.0 - smoothstep(0.15, 0.55, d);
    p.colour = mix(vec3(0.34, 0.40, 0.06), vec3(0.86, 0.50, 0.035), smoothstep(0.2, 0.45, tone)) * (0.55 + 0.55 * knob);
    p.thin = 0.10; p.gloss = 0.22; p.relief = knob * 1.5;
  }
  return p;
}`;

const twist = /* glsl */ `
uniform vec3 uA, uB, uC;    // the stem as a curve: root, bend, tip
uniform float uGrow;
vec3 along(float t) { return mix(mix(uA, uB, t), mix(uB, uC, t), t); }`;

/** Shared by the picture and by the shadow, so a flower always casts its own shape. */
export const headVert = /* glsl */ `
attribute vec3 aAt0, aAt1, aAt2, aAt3, aN0, aN1, aN2, aN3, aSkin;
attribute vec2 aUv;
uniform vec4 uMix;
varying vec3 vAt, vN, vSkin; varying vec2 vPetal;
void main() {
  vec3 p = aAt0 * uMix.x + aAt1 * uMix.y + aAt2 * uMix.z + aAt3 * uMix.w;
  vec3 n = aN0 * uMix.x + aN1 * uMix.y + aN2 * uMix.z + aN3 * uMix.w;
  vPetal = aUv; vSkin = aSkin;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vAt = w.xyz;
  vN = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const stalkVert = /* glsl */ `
attribute vec3 aSkin;
attribute vec2 aUv, aHold;
varying vec3 vAt, vN, vSkin; varying vec2 vPetal;
${twist}
void main() {
  bool leaf = aHold.x > -0.5;
  float t = leaf ? aHold.x : position.y * uGrow;
  vec3 at = along(t), dir = normalize(along(t + 0.02) - along(t - 0.02));
  vec3 z = normalize(cross(vec3(1.0, 0.0, 0.0), dir)), x = cross(dir, z);
  float big = leaf ? smoothstep(0.0, 0.42, uGrow - aHold.x * 0.75) : smoothstep(0.0, 0.25, uGrow);
  vec3 local = leaf ? position * big : vec3(position.x, 0.0, position.z) * big;
  vec3 p = at + x * local.x + dir * local.y + z * local.z;
  vN = x * normal.x + dir * normal.y + z * normal.z;
  vPetal = aUv; vSkin = aSkin;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vAt = w.xyz;
  vN = mat3(modelMatrix) * vN;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/**
 * Petals are thin and wet with light. Besides reflecting it they let it
 * through, which is why the sun sits behind the flowers and not in front.
 */
export const floraFrag = /* glsl */ `
precision highp float;
precision highp sampler2DShadow;
varying vec3 vAt, vN, vSkin; varying vec2 vPetal;
uniform float uLight, uVary, uTime;
uniform vec4 uLamp;            // the visitor's own light: place and strength
uniform sampler2D uShade;
uniform mat4 uShadeAt;
const vec3 KEY = vec3(-0.46, 0.62, -0.42);
${filmGlsl}
${petalGlsl}
float shadow(vec3 at, vec3 n) {
  vec4 p = uShadeAt * vec4(at + n * 0.012, 1.0);
  vec3 q = p.xyz * 0.5 + 0.5;
  float turn = fh(gl_FragCoord.xy) * 6.2832, lit = 0.0;
  for (int i = 0; i < 9; i++) {
    float a = float(i) * 2.399 + turn, r = sqrt((float(i) + 0.5) / 9.0) * 0.0045;
    lit += step(q.z - 0.0022, texture2D(uShade, q.xy + vec2(cos(a), sin(a)) * r).r);
  }
  return lit / 9.0;
}
void main() {
  Petal m = petalAt(vSkin.x, vSkin.y, vPetal, uVary);
  vec3 view = normalize(cameraPosition - vAt), n = normalize(vN);
  if (dot(n, view) < 0.0) n = -n;
  // Veins and pores as relief.
  vec3 dx = dFdx(vAt), dy = dFdy(vAt), rx = cross(dy, n), ry = cross(n, dx);
  float det = dot(dx, rx);
  vec3 bump = (rx * dFdx(m.relief) + ry * dFdy(m.relief)) * sign(det);
  float size = clamp(0.012 / max(length(dx), 1e-5), 0.0, 1.0);
  n = normalize(n - bump / max(abs(det), 1e-9) * 0.0036 * size);

  vec3 key = normalize(KEY), fill = normalize(vec3(0.62, 0.40, 0.75));
  vec3 keyC = mix(vec3(5.0, 2.75, 1.55), vec3(5.2, 4.75, 3.95), uLight), fillC = mix(vec3(0.95, 0.70, 0.80), vec3(1.05, 1.12, 1.15), uLight);
  vec3 up = mix(vec3(0.52, 0.32, 0.46), vec3(0.92, 0.98, 1.00), uLight), low = mix(vec3(0.22, 0.10, 0.17), vec3(0.42, 0.46, 0.34), uLight);
  float shade = shadow(vAt, normalize(vN)), hollow = vSkin.z * vSkin.z * mix(0.7, 1.0, vSkin.z);
  float d = dot(n, key), f = dot(n, fill), facing = max(dot(n, view), 0.0);

  vec3 c = m.colour;
  vec3 col = c * (mix(low, up, n.y * 0.5 + 0.5) * hollow + keyC * max(d, 0.0) * shade * 0.34 + fillC * max(f * 0.75 + 0.25, 0.0) * hollow * 0.52);
  // Light through the petal comes out more saturated than it went in.
  col += pow(c, vec3(1.35)) * keyC * m.thin * (0.25 + 0.75 * max(-d, 0.0)) * mix(0.28, 1.0, shade) * 0.44;
  // The fine down on a petal catches light at its edge.
  col += mix(c, vec3(1.0), 0.35) * pow(1.0 - facing, 3.5) * (up * 0.45 + keyC * 0.05 * shade) * hollow;
  float rough = mix(0.62, 0.24, m.gloss), a2 = rough * rough; a2 *= a2;
  for (int i = 0; i < 2; i++) {
    vec3 l = i == 0 ? key : fill, h = normalize(l + view);
    float nh = max(dot(n, h), 0.0), q = nh * nh * (a2 - 1.0) + 1.0, nl = max(dot(n, l), 0.0);
    float spec = a2 / (3.1416 * q * q) * (0.035 + 0.965 * pow(1.0 - max(dot(h, view), 0.0), 5.0)) * nl * 0.25 / max(facing * 0.8 + 0.2, 0.05);
    col += (i == 0 ? keyC * shade : fillC * hollow) * min(spec, 3.0) * m.gloss * 1.6;
  }
  // The visitor's light.
  vec3 to = uLamp.xyz - vAt;
  float near = uLamp.w / (0.35 + dot(to, to));
  to = normalize(to);
  col += vec3(1.0, 0.90, 0.74) * near * (c * (max(dot(n, to), 0.0) * hollow + max(-dot(n, to), 0.0) * m.thin * 0.7) + 0.10 * m.gloss * pow(max(dot(n, normalize(to + view)), 0.0), 40.0));
  gl_FragColor = vec4(film(col * mix(0.92, 0.80, uLight)), 1.0);
}`;

export const shadeFrag = `void main() { gl_FragColor = vec4(1.0); }`;
