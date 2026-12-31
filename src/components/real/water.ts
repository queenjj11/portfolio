import {
  HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping, RGBAFormat, Scene,
  ShaderMaterial, UnsignedByteType, WebGLRenderTarget, type WebGLRenderer,
} from "three";
import { rng } from "@/lib/photogram";
import { skyGlsl } from "./sky";

const flat = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Forty small waves of many lengths, all of which fit the tile exactly, so it repeats without a seam. */
function ripples() {
  const r = rng(31), out: string[] = [];
  while (out.length < 40) {
    const long = 1.5 + r() ** 1.7 * 25, turn = (r() + r() + r() - 1.5) * 1.9;
    const kx = Math.round(Math.sin(turn) * long), ky = Math.round(Math.cos(turn) * long);
    const k = Math.hypot(kx, ky);
    if (k < 1.4) continue;
    // Steepness spread evenly over the lengths, and deep-water speed: long waves run faster.
    const steep = 0.052 * (0.6 + r() * 0.8) * Math.min(1, 9 / k) ** 0.35;
    out.push(`w(vec2(${kx}.0, ${ky}.0), ${(steep / k).toFixed(6)}, ${(Math.sqrt(k) * 1.55).toFixed(4)}, ${(r() * 6.283).toFixed(4)});`);
  }
  return out.join("\n  ");
}

const rippleFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
void main() {
  vec2 p = vUv * 6.28318531, s = vec2(0.0);
  float h = 0.0;
  #define w(k, a, o, f) { float q = dot(k, p) - uTime * o + f; h += a * sin(q); s += a * k * cos(q); }
  ${ripples()}
  // Slopes, and their squares: what the mip maps lose in detail they keep as roughness.
  gl_FragColor = vec4(s, dot(s, s), h);
}`;

/** R: lace of foam, G: bubbles, B and A: two smooth noises. Tiles. */
const foamFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
vec2 h2(vec2 p, float n) { p = mod(p, n); vec3 a = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }
float noise(vec2 p, float n) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(h2(i, n).x, h2(i + vec2(1, 0), n).x, f.x), mix(h2(i + vec2(0, 1), n).x, h2(i + vec2(1, 1), n).x, f.x), f.y);
}
float fbm(vec2 p, float n) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * noise(p * n, n); n *= 2.0; a *= 0.52; } return v; }
vec2 cells(vec2 p, float n) {
  p *= n; vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), r = g + h2(i + g, n) - f; float d = dot(r, r);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return sqrt(vec2(a, b));
}
void main() {
  vec2 p = vUv, w = vec2(fbm(p, 4.0), fbm(p + 0.37, 4.0)) - 0.5;
  float lace = 0.0, a = 0.55;
  // Strands between holes, at three sizes.
  for (int i = 0; i < 3; i++) {
    float n = i == 0 ? 6.0 : i == 1 ? 15.0 : 34.0;
    vec2 c = cells(p + w * (0.16 / float(i + 1)), n);
    lace += a * (1.0 - smoothstep(0.02, 0.62, c.y - c.x));
    a *= 0.55;
  }
  float body = fbm(p + 0.6, 5.0);
  vec2 b = cells(p + w * 0.05, 60.0), t = cells(p + 0.2, 110.0);
  float bubbles = max(smoothstep(0.42, 0.05, b.x), 0.7 * smoothstep(0.45, 0.1, t.x));
  gl_FragColor = vec4(clamp(lace * 0.72 + body * 0.42 - 0.02, 0.0, 1.0), bubbles, fbm(p + 0.11, 3.0), fbm(p + 0.73, 8.0));
}`;

/** The moving surface detail and the foam, made on the graphics card so nothing has to be downloaded. */
export function createWater(renderer: WebGLRenderer) {
  const quad = new Mesh(new PlaneGeometry(2, 2)), scene = new Scene(), camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false;
  scene.add(quad);
  const make = (size: number, type: typeof HalfFloatType | typeof UnsignedByteType) => new WebGLRenderTarget(size, size, {
    type, format: RGBAFormat, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter,
    generateMipmaps: true, depthBuffer: false, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
  });
  const ripple = make(256, HalfFloatType), foam = make(512, UnsignedByteType);
  const move = new ShaderMaterial({ vertexShader: flat, fragmentShader: rippleFrag, uniforms: { uTime: { value: 0 } }, depthTest: false });
  const once = new ShaderMaterial({ vertexShader: flat, fragmentShader: foamFrag, depthTest: false });
  const draw = (target: WebGLRenderTarget, material: ShaderMaterial) => {
    quad.material = material;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(before);
  };
  draw(foam, once);
  once.dispose();
  return {
    uniforms: { uRipple: { value: ripple.texture }, uFoam: { value: foam.texture } },
    step(time: number) {
      move.uniforms.uTime.value = time;
      draw(ripple, move);
    },
    dispose() {
      [ripple, foam, move, quad.geometry].forEach((t) => t.dispose());
    },
  };
}

/**
 * How water looks: a mirror whose sharpness depends on how much ripple each
 * pixel covers, over a body that swallows red light first.
 */
export const waterGlsl = /* glsl */ `
${skyGlsl}
uniform sampler2D uRipple, uFoam;
#ifdef MIRROR
uniform sampler2D uMirror;
#endif
uniform vec2 uRes;

struct Water {
  vec3 at, normal, across, along;   // place, large-scale normal and two directions in the surface
  vec2 p;                           // where the ripples are read, already moved by the current
  float rough;                      // how strong the ripples are
  vec3 body, glow;                  // colour looking down into it, and of light coming through
  float mirror;                     // how much of the planar reflection applies here
};

vec3 shadeWater(Water w, out vec3 n) {
  vec3 view = cameraPosition - w.at;
  float far = length(view);
  view /= far;
  mat2 turn = mat2(0.80, 0.60, -0.60, 0.80);
  vec4 a = texture2D(uRipple, w.p * 0.17), b = texture2D(uRipple, turn * w.p * 0.47 + 0.3), c = texture2D(uRipple, turn * turn * w.p * 1.31 + 0.7);
  vec2 s = (a.rg * 0.72 + b.rg * 0.85 + c.rg * 0.62) * w.rough;
  float lost = ((a.b - dot(a.rg, a.rg)) * 0.52 + (b.b - dot(b.rg, b.rg)) * 0.72 + (c.b - dot(c.rg, c.rg)) * 0.38) * w.rough * w.rough;
  lost = max(lost, 0.0) + 0.00025;
  n = normalize(w.normal - w.across * s.x - w.along * s.y);
  float facing = min(dot(n, view), 1.0);
  if (facing < 0.02) { n = normalize(n + view * (0.03 - facing)); facing = 0.03; }

  float sigma = sqrt(lost);
  float fres = 0.02 + 0.98 * pow(1.0 - facing, 5.0 * exp(-2.69 * sigma)) / (1.0 + 22.7 * pow(sigma, 1.5));
  vec3 ray = reflect(-view, n);
  ray.y = abs(ray.y) + sigma * 0.25;
  vec3 seen = skyAt(ray, clamp(log2(sigma * 700.0), 0.0, 6.5));
  #ifdef MIRROR
  // What stands in or over the water. Ripples pull it into vertical shreds.
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 pull = vec2(s.x * 0.10 + (n.x - w.normal.x) * 0.05, s.y * 0.30) * min(1.0, 7.0 / far);
  vec4 m = textureLod(uMirror, clamp(uv + pull, 0.002, 0.998), clamp(sigma * 9.0, 0.0, 3.0));
  seen = mix(seen, m.rgb / max(m.a, 0.001), clamp(m.a, 0.0, 1.0) * w.mirror);
  #endif

  vec3 sun = SUN, h = normalize(view + sun);
  // Sun glitter from the part of the ripples that is too small to see.
  float up = max(dot(h, n), 0.05), spread = lost * 1.2 + 0.0012;
  float tilt = (1.0 - up * up) / (up * up);
  float glint = exp(-tilt / (2.0 * spread)) / (6.2832 * spread) / (up * up * up * up);
  float hf = 0.02 + 0.98 * pow(1.0 - clamp(dot(h, view), 0.0, 1.0), 5.0);
  vec3 spark = SUNLIGHT * min(glint * hf * 0.25 / max(facing, 0.12), 14.0) * smoothstep(-0.05, 0.10, dot(w.normal, sun));

  float through = pow(max(dot(-view, sun), 0.0), 3.0) * 0.6 + 0.25 * max(dot(n, sun), 0.0);
  vec3 body = w.body * (ambient(vec3(0.0, 1.0, 0.0)) * 0.9 + SUNLIGHT * 0.035) + w.glow * SUNLIGHT * through;
  return mix(body, seen, fres) + spark;
}

/** Foam at a coverage of 0 to 1: first a few strands, then lace, then solid. Returns colour and cover. */
vec4 foamAt(vec2 p, float cover, vec3 n) {
  vec4 a = texture2D(uFoam, p * 0.23), b = texture2D(uFoam, p * 0.61 + 0.4), c = texture2D(uFoam, p * 1.7 + 0.2);
  float lace = a.r * 0.52 + b.r * 0.32 + c.r * 0.16;
  // Never quite closed: water keeps showing between the bubbles.
  float edge = 1.0 - cover * 0.94;
  float k = smoothstep(edge - 0.02, edge + 0.26, lace) * smoothstep(0.0, 0.06, cover);
  // Relief, measured in the texture itself: thick foam stands up and shades itself.
  vec2 e = vec2(0.006, 0.0);
  float high = lace + a.b * 0.8;
  float hx = texture2D(uFoam, p * 0.23 + e.xy).r * 0.6 + texture2D(uFoam, p * 0.61 + 0.4 + e.xy * 2.0).r * 0.4 - (a.r * 0.6 + b.r * 0.4);
  float hy = texture2D(uFoam, p * 0.23 + e.yx).r * 0.6 + texture2D(uFoam, p * 0.61 + 0.4 + e.yx * 2.0).r * 0.4 - (a.r * 0.6 + b.r * 0.4);
  vec3 bump = normalize(n - vec3(hx, 0.0, hy) * 3.4 * k);
  float hollow = 0.42 + 0.58 * smoothstep(edge, edge + 0.55, lace);
  vec3 lit = SUNLIGHT * (0.12 + 0.42 * max(dot(bump, SUN), 0.0)) + ambient(bump) * 1.05;
  // Bubbles scatter light evenly, so foam reads white even at dusk.
  lit = mix(lit, vec3(dot(lit, vec3(0.30, 0.50, 0.20))) * vec3(1.08, 1.0, 0.98), 0.42);
  return vec4(lit * hollow * (0.92 + 0.10 * c.g), k * 0.96);
}`;
