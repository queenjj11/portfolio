import { noiseGlsl } from "@/components/living/shaders";
import { paletteGlsl } from "@/lib/palette";

/**
 * A skeleton from the ribs up, as a solid shape worked out per pixel, so it can
 * turn and be lit. The photograph runs from -1 to 1 both ways; before it is
 * fitted to the face, the head is 0.84 tall and centred on (0, 0.34).
 */
export const bodyFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uTurn;     // how far the head has turned
uniform vec2 uBeam;     // the torch, in frame units
uniform float uReach;
uniform vec3 uFace;     // where the face is in the picture: x, y, scale
uniform float uTilt;    // how far the head leans, in radians
uniform float uBreath;

float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float egg(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
float rod(vec3 p, vec3 a, vec3 b, float r) { vec3 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)) - r; }
float brick(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
vec3 turn(vec3 p, vec2 a) {
  float c = cos(a.x), s = sin(a.x); p.xz = mat2(c, s, -s, c) * p.xz;
  c = cos(a.y); s = sin(a.y); p.yz = mat2(c, s, -s, c) * p.yz;
  return p;
}

/** A row of teeth along a curved jaw. */
float teeth(vec3 p, float y, float tall, float radius) {
  vec2 q = p.xz - vec2(0.0, 0.36);
  float a = atan(q.x, q.y), step_ = 0.2;
  float n = clamp(floor(a / step_ + 0.5), -5.0, 5.0);
  float b = a - n * step_;
  vec3 local = vec3(sin(b) * length(q), p.y - y, cos(b) * length(q) - radius);
  return brick(local, vec3(0.031, tall, 0.035), 0.022);
}

/** Skull, in units where the chin is at -1 and the crown at 1. */
float skull(vec3 p) {
  vec3 m = vec3(abs(p.x), p.yz);
  float d = egg(p - vec3(0.0, 0.36, -0.12), vec3(0.70, 0.64, 0.84));
  d = smin(d, egg(p - vec3(0.0, 0.16, 0.36), vec3(0.54, 0.36, 0.38)), 0.16);
  d = smax(d, -egg(m - vec3(0.90, 0.10, 0.34), vec3(0.27, 0.34, 0.36)), 0.16);
  float face = egg(p - vec3(0.0, -0.26, 0.34), vec3(0.38, 0.42, 0.34));
  face = smin(face, egg(p - vec3(0.0, -0.53, 0.44), vec3(0.27, 0.15, 0.27)), 0.10);
  d = smin(d, face, 0.10);
  d = smin(d, rod(m, vec3(0.10, 0.10, 0.70), vec3(0.42, 0.12, 0.56), 0.055), 0.09);
  // Cheekbones, and the thin arch back to the ear.
  d = smin(d, rod(m, vec3(0.26, -0.26, 0.60), vec3(0.54, -0.15, 0.40), 0.075), 0.09);
  d = smin(d, rod(m, vec3(0.54, -0.15, 0.40), vec3(0.67, -0.07, -0.04), 0.035), 0.05);
  // Sockets, nose and the hollow under the cheek.
  vec3 e = m - vec3(0.265, -0.045, 0.74);
  e.xy = mat2(0.97, 0.22, -0.22, 0.97) * e.xy;
  d = smax(d, -egg(e, vec3(0.185, 0.160, 0.36)), 0.05);
  d = smin(d, rod(p, vec3(0.0, 0.02, 0.70), vec3(0.0, -0.19, 0.80), 0.042), 0.05);
  float nose = min(egg(m - vec3(0.052, -0.375, 0.76), vec3(0.066, 0.095, 0.26)), egg(p - vec3(0.0, -0.29, 0.78), vec3(0.052, 0.13, 0.24)));
  d = smax(d, -nose, 0.025);
  d = smax(d, -egg(m - vec3(0.47, -0.47, 0.36), vec3(0.17, 0.17, 0.26)), 0.07);
  d = min(d, teeth(p, -0.655, 0.060, 0.330));
  // The jaw hangs a little open, so it reads as its own bone.
  vec3 j = m - vec3(0.0, -0.035, 0.0);
  float jaw = rod(j, vec3(0.57, -0.20, -0.02), vec3(0.51, -0.66, 0.05), 0.065);
  jaw = smin(jaw, rod(j, vec3(0.51, -0.66, 0.05), vec3(0.20, -0.86, 0.50), 0.085), 0.09);
  jaw = smin(jaw, rod(j, vec3(0.20, -0.86, 0.50), vec3(0.0, -0.87, 0.57), 0.095), 0.09);
  jaw = smin(jaw, egg(j - vec3(0.0, -0.91, 0.62), vec3(0.15, 0.075, 0.09)), 0.07);
  d = min(d, jaw);
  d = min(d, teeth(p, -0.800, 0.050, 0.315));
  return d;
}

float bones(vec3 p) {
  vec3 h = (p - vec3(0.0, 0.34, 0.0)) / 0.42;
  float c = cos(uTilt), s = sin(uTilt);
  h.xy = mat2(c, -s, s, c) * h.xy;
  float head = skull(turn(h, uTurn)) * 0.42;
  p.y -= uBreath * 0.006;
  vec3 m = vec3(abs(p.x), p.yz);
  float d = head;
  // Neck and spine.
  float curve = -0.12 + 0.05 * sin((p.y + 0.4) * 3.0);
  float n = clamp(floor((p.y + 0.10) / 0.092 + 0.5), -10.0, 0.0);
  vec3 v = vec3(m.x, p.y + 0.10 - n * 0.092, p.z - curve);
  float grow = 1.0 - n * 0.035;
  float spine = brick(v, vec3(0.066 * grow, 0.032, 0.06), 0.022);
  spine = smin(spine, rod(v, vec3(0.05, 0.0, -0.01), vec3(0.115 * grow, 0.010, -0.05), 0.017), 0.03);
  d = min(d, spine);
  // Collarbones, shoulder blades and arms.
  float collar = rod(m, vec3(0.055, -0.475, 0.16), vec3(0.24, -0.445, 0.17), 0.028);
  collar = smin(collar, rod(m, vec3(0.24, -0.445, 0.17), vec3(0.58, -0.385, -0.02), 0.024), 0.05);
  d = min(d, collar);
  float blade = egg(turn(m - vec3(0.43, -0.62, -0.22), vec2(0.35, 0.0)), vec3(0.15 + (p.y + 0.6) * 0.16, 0.30, 0.035));
  blade = smin(blade, rod(m, vec3(0.30, -0.50, -0.20), vec3(0.61, -0.40, -0.07), 0.028), 0.04);
  d = min(d, blade);
  float arm = length(m - vec3(0.655, -0.475, -0.03)) - 0.076;
  arm = smin(arm, rod(m, vec3(0.67, -0.52, -0.03), vec3(0.735, -1.3, 0.0), 0.043), 0.07);
  d = min(d, arm);
  // Breastbone and ribs. Each rib slopes down as it comes forward.
  d = min(d, smin(brick(p - vec3(0.0, -0.535, 0.20), vec3(0.068, 0.058, 0.022), 0.02), brick(p - vec3(0.0, -0.85, 0.262), vec3(0.036, 0.26, 0.018), 0.016), 0.03));
  float ribs = 9.0;
  for (int i = 0; i < 7; i++) {
    float k = float(i);
    vec2 r = vec2(0.215 + 0.062 * k - 0.0052 * k * k, 0.20 + 0.020 * k);
    vec3 q = p - vec3(0.0, -0.475 - k * 0.092, 0.045);
    q.y += (q.z + 0.1) * 0.42 + abs(q.x) * 0.10;
    float ring = (length(q.xz / r) - 1.0) * min(r.x, r.y);
    ribs = min(ribs, length(vec2(ring, q.y * 0.86)) - 0.0185);
  }
  return min(d, ribs);
}

void main() {
  vec2 at = vUv * 2.0 - 1.0;
  gl_FragColor = vec4(0.0);
  if (length(at - uBeam) > uReach) return;
  // Move into the body's own frame, wherever the face is in the picture.
  at = (at - uFace.xy) / uFace.z + vec2(0.0, 0.34);
  vec3 eye = vec3(0.0, 0.1, 5.2), dir = normalize(vec3(at.x, at.y - 0.1, -5.2));
  float t = 4.0, d = 0.0;
  for (int i = 0; i < 64; i++) {
    d = bones(eye + dir * t);
    if (d < 0.0012 || t > 6.4) break;
    t += d * 0.86;
  }
  if (t > 6.4 || d > 0.02) return;
  vec3 p = eye + dir * t;
  vec2 o = vec2(0.0022, -0.0022);
  vec3 n = normalize(o.xyy * bones(p + o.xyy) + o.yyx * bones(p + o.yyx) + o.yxy * bones(p + o.yxy) + o.xxx * bones(p + o.xxx));
  float open = clamp(bones(p + n * 0.05) / 0.05, 0.0, 1.0) * 0.5 + clamp(bones(p + n * 0.14) / 0.14, 0.0, 1.0) * 0.5;
  vec2 torch = (uBeam - uFace.xy) / uFace.z + vec2(0.0, 0.34);
  vec3 lamp = normalize(vec3(torch, 1.25) - p);
  float lit = max(dot(n, lamp), 0.0), rim = pow(1.0 - max(n.z, 0.0), 2.5);
  // r: how lit, g: how much edge, b: how near, a: there is something here.
  gl_FragColor = vec4(lit * open * open, rim * open, clamp((p.z + 0.4) / 0.9, 0.0, 1.0), 1.0);
}`;

/**
 * The portrait, cut out and standing in the river. Its inner side dissolves into
 * the view like ink in water, and a torch shows what is underneath.
 */
export const portraitFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uPhoto, uBones, uCode, uInk, uVel;
uniform vec2 uSize;       // canvas, in CSS pixels
uniform vec3 uPlace;      // the photograph: left, bottom and side, in CSS pixels
uniform vec2 uMelt;       // where it starts to dissolve and where it is whole, in CSS pixels from the left
uniform vec2 uFaceAt;     // in the photograph's uv
uniform vec2 uBeam;       // canvas uv
uniform float uRadius, uOn, uWide, uTime, uDevelop, uLight, uCols, uPx;
${paletteGlsl}
${noiseGlsl}

void main() {
  vec2 px = vUv * uSize, flow = texture2D(uVel, vUv).xy;
  float t = uTime;
  vec2 still = (px - uPlace.xy) / uPlace.z;
  // The water moves the hair and the shoulders. The face stays nearly still, so it is always a true likeness.
  float loose = smoothstep(0.17, 0.46, length((still - uFaceAt) * vec2(1.25, 0.9)));
  vec2 w = px / 190.0;
  vec2 sway = vec2(noise(w + vec2(0.0, t * 0.30)) - 0.5, noise(w * 1.1 + vec2(7.0, -t * 0.25)) - 0.5);
  vec2 bend = sway * mix(1.5, 13.0, loose) + clamp(flow * 46.0, -34.0, 34.0) * mix(0.22, 1.0, loose);
  vec2 uv = (px - bend - uPlace.xy) / uPlace.z;
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));

  // Premultiplied, so loose strands of hair keep their colour.
  vec4 photo = texture2D(uPhoto, uv) * inside.x * inside.y;
  // Dissolves from the middle of the screen, in curls that keep turning.
  float curl = fbm(px / 120.0 + vec2(-t * 0.06, t * 0.045) + flow * 1.5) - 0.5;
  float melt = smoothstep(uMelt.x, uMelt.y, px.x + curl * (uMelt.y - uMelt.x) * 1.3 - bend.x);
  // Comes up the way a print does in the tray.
  float grown = uDevelop >= 1.0 ? 1.0 : smoothstep(0.0, 0.34, uDevelop * 1.36 - fbm(uv * 2.8 + 2.0) * 0.72 - (1.0 - uv.y) * 0.28);
  photo *= melt * grown;

  // The sky behind catches the outline.
  float round_ = textureLod(uPhoto, uv, 5.0).a;
  vec3 sky = mix(vec3(1.0, 0.62, 0.36), vec3(0.86, 0.95, 0.92), uLight);
  vec3 seen = photo.rgb + sky * photo.a * pow(clamp(1.0 - round_, 0.0, 1.0), 1.4) * 0.55;

  vec4 col = vec4(seen, photo.a);
  // Most of the time the torch is off, and none of this is needed.
  if (uOn > 0.005) {
    // The torch has a loose, wet edge, and spills a little light on what is around it.
    vec2 off = px - uBeam * uSize;
    float far = length(off), ragged = (fbm(px / 52.0 + t * 0.22) - 0.45) * uRadius * 0.24 + dot(flow, off / max(far, 1.0)) * 24.0;
    float through = (1.0 - smoothstep(uRadius * 0.82, uRadius * 0.98, far + ragged)) * uOn;
    float ring = exp(-pow((far + ragged - uRadius * 0.95) / (uRadius * 0.08), 2.0)) * uOn;
    seen += seen * exp(-far * far / (uRadius * uRadius * 3.0)) * 0.12 * uOn;

    // Code, set in a grid. The characters change; the shapes they fill do not.
    float cell = uPlace.z / uCols;
    vec2 g = uv * uPlace.z / vec2(cell, cell * 1.22), id = floor(g), in_ = fract(g);
    float shift = floor(t * (1.2 + 3.0 * hash(vec2(id.x, 2.0))) + hash(vec2(id.x, 9.0)) * 40.0);
    // The detail level is fixed, because it cannot be guessed across the edge of a character.
    float ink = textureLod(uCode, vec2((mod(id.x * 7.0, 48.0) + in_.x) / 48.0, (mod(id.y + shift, 40.0) + in_.y) / 40.0), log2(max(1.0, 26.0 * uPx / cell)) * 0.6).r;
    vec4 b = texture2D(uBones, uv) * inside.x * inside.y;
    // Light and hollow are pushed apart, so eye sockets stay dark at this few characters.
    float lit = b.a * pow(clamp(b.r * 1.25 + b.g * 0.22, 0.0, 1.0), 1.25) * (0.22 + 0.78 * smoothstep(0.12, 0.72, b.z));
    float fall = 1.0 - 0.45 * smoothstep(0.0, uRadius, far);
    vec3 under = mix(n_deep * 0.5, n_deep, fall);
    under += n_teal * ink * (1.0 - b.a) * 0.42 * fall;
    vec3 bone = mix(n_wasabi, vec3(1.0, 0.99, 0.90), smoothstep(0.35, 0.95, lit));
    bone = mix(bone, n_persimmon, clamp(b.g * 1.5 - b.r * 1.1, 0.0, 0.9));
    under += bone * (lit * (ink * 1.35 + 0.34) + b.a * (b.g * 0.35 * (ink + 0.25) + ink * 0.05)) * fall;

    // Around the outline the torch leaves only a haze of code over the river.
    float haze = through * (1.0 - uWide) * smoothstep(uMelt.x - 40.0, uMelt.y, px.x) * 0.62;
    col = vec4(mix(seen, under * photo.a, through), photo.a);
    col += vec4(under * haze, haze) * (1.0 - col.a);
    col.rgb += vec3(1.0, 0.82, 0.55) * ring * (0.10 + 0.14 * photo.a) * smoothstep(uMelt.x - 40.0, uMelt.y, px.x);
  }

  // The colour the pointer trails runs out over the river, but keeps off the photograph.
  vec3 dye = texture2D(uInk, vUv).rgb;
  vec3 tint = dye.r * n_persimmon + dye.g * n_wasabi + dye.b * n_salmon;
  float amount = dye.r + dye.g + dye.b;
  vec2 rim = smoothstep(vec2(0.0), vec2(90.0), px) * smoothstep(vec2(0.0), vec2(90.0), uSize - px);
  float cover = min(0.5, amount * 0.5) * mix(1.0, 0.08, photo.a) * rim.x * rim.y;
  col = mix(col, vec4(tint / max(amount, 1e-3), 1.0), cover);
  // The canvas is premultiplied.
  gl_FragColor = col;
}`;
