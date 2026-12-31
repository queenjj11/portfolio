import {
  HalfFloatType, LinearFilter, Mesh, OrthographicCamera, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector3, Vector4,
  WebGLRenderTarget, type WebGLRenderer,
} from "three";
import { quadVert } from "@/components/hero/shaders";

/**
 * Ink in water. A small stable-fluids solver after Jos Stam: carry the velocity
 * along itself, find where it piles up, solve for the pressure that evens it
 * out, then carry the ink. The grid is tiny, so a whole step costs less than
 * one full-screen effect.
 */
const GRID = 88;
const INK = 176;
const PRESSURE_STEPS = 9;

const carry = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uVel, uSrc;
uniform float uDt, uKeep, uAspect, uReach;
uniform vec4 uStroke;
uniform vec3 uAdd;
void main() {
  vec2 from = vUv - uDt * texture2D(uVel, vUv).xy / vec2(uAspect, 1.0);
  vec3 c = texture2D(uSrc, from).rgb * uKeep;
  vec2 k = vec2(uAspect, 1.0), a = uStroke.xy * k, b = uStroke.zw * k, p = vUv * k;
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  float d = length(p - a - ab * t);
  gl_FragColor = vec4(c + uAdd * exp(-d * d * uReach), 1.0);
}`;

const diverge = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uVel;
uniform vec2 uTexel;
void main() {
  float l = texture2D(uVel, vUv - vec2(uTexel.x, 0.0)).x, r = texture2D(uVel, vUv + vec2(uTexel.x, 0.0)).x;
  float b = texture2D(uVel, vUv - vec2(0.0, uTexel.y)).y, t = texture2D(uVel, vUv + vec2(0.0, uTexel.y)).y;
  gl_FragColor = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
}`;

const relax = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uPre, uDiv;
uniform vec2 uTexel;
void main() {
  float s = texture2D(uPre, vUv - vec2(uTexel.x, 0.0)).x + texture2D(uPre, vUv + vec2(uTexel.x, 0.0)).x
          + texture2D(uPre, vUv - vec2(0.0, uTexel.y)).x + texture2D(uPre, vUv + vec2(0.0, uTexel.y)).x;
  gl_FragColor = vec4((s - texture2D(uDiv, vUv).x) * 0.25, 0.0, 0.0, 1.0);
}`;

const even = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uPre, uVel;
uniform vec2 uTexel;
void main() {
  vec2 g = vec2(
    texture2D(uPre, vUv + vec2(uTexel.x, 0.0)).x - texture2D(uPre, vUv - vec2(uTexel.x, 0.0)).x,
    texture2D(uPre, vUv + vec2(0.0, uTexel.y)).x - texture2D(uPre, vUv - vec2(0.0, uTexel.y)).x);
  gl_FragColor = vec4(texture2D(uVel, vUv).xy - 0.5 * g, 0.0, 1.0);
}`;

const target = () =>
  new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });

export function createFluid(renderer: WebGLRenderer, quad: Mesh, scene: Scene, camera: OrthographicCamera) {
  let vel = [target(), target()], pre = [target(), target()], ink = [target(), target()];
  const div = target();
  const all = [...vel, ...pre, ...ink, div];
  const make = (fragmentShader: string, uniforms: ShaderMaterial["uniforms"]) => new ShaderMaterial({ vertexShader: quadVert, fragmentShader, uniforms });
  const texel = { value: new Vector2() }, aspect = { value: 1 };
  const carryM = make(carry, {
    uVel: { value: null }, uSrc: { value: null }, uDt: { value: 0 }, uKeep: { value: 1 }, uAspect: aspect,
    uReach: { value: 0 }, uStroke: { value: new Vector4() }, uAdd: { value: new Vector3() },
  });
  const divM = make(diverge, { uVel: { value: null }, uTexel: texel });
  const relaxM = make(relax, { uPre: { value: null }, uDiv: { value: null }, uTexel: texel });
  const evenM = make(even, { uPre: { value: null }, uVel: { value: null }, uTexel: texel });

  const pass = (m: ShaderMaterial, to: WebGLRenderTarget) => {
    quad.material = m;
    renderer.setRenderTarget(to);
    renderer.render(scene, camera);
  };
  let idle = 99;
  const last = new Vector2(-1, -1);

  return {
    get ink() { return ink[0].texture; },
    get velocity() { return vel[0].texture; },
    resize(ratio: number) {
      aspect.value = ratio;
      const size = (n: number): [number, number] => [Math.round(n * Math.max(ratio, 0.5)), n];
      [...vel, ...pre, div].forEach((t) => t.setSize(...size(GRID)));
      ink.forEach((t) => t.setSize(...size(INK)));
      const [w, h] = size(GRID);
      texel.value.set(1 / w, 1 / h);
      idle = 99;
    },
    /** `x`, `y` from 0 to 1. `tint` is how much of each ink the pointer carries. */
    step(x: number, y: number, dt: number, tint: [number, number, number]) {
      if (last.x < 0) last.set(x, y);
      const dx = (x - last.x) * aspect.value, dy = y - last.y, moved = Math.hypot(dx, dy);
      idle = moved > 0.0006 ? 0 : idle + dt;
      // Once the ink has faded there is nothing left to work out.
      if (idle > 5) { last.set(x, y); return; }
      const jump = moved > 0.5;
      const u = carryM.uniforms;
      u.uStroke.value.set(last.x, last.y, x, y);
      u.uDt.value = dt;
      last.set(x, y);

      u.uVel.value = u.uSrc.value = vel[0].texture;
      u.uKeep.value = Math.exp(-dt * 1.1);
      u.uReach.value = 420;
      const push = jump ? 0 : Math.min(0.5, 0.55 * moved / Math.max(dt, 0.004)) / Math.max(moved, 1e-5);
      u.uAdd.value.set(dx * push, dy * push, 0);
      pass(carryM, vel[1]);
      vel = [vel[1], vel[0]];

      divM.uniforms.uVel.value = vel[0].texture;
      pass(divM, div);
      relaxM.uniforms.uDiv.value = div.texture;
      for (let i = 0; i < PRESSURE_STEPS; i++) {
        relaxM.uniforms.uPre.value = pre[0].texture;
        pass(relaxM, pre[1]);
        pre = [pre[1], pre[0]];
      }
      evenM.uniforms.uPre.value = pre[0].texture;
      evenM.uniforms.uVel.value = vel[0].texture;
      pass(evenM, vel[1]);
      vel = [vel[1], vel[0]];

      u.uVel.value = vel[0].texture;
      u.uSrc.value = ink[0].texture;
      u.uKeep.value = Math.exp(-dt * 0.95);
      u.uReach.value = 900;
      const amount = jump ? 0 : Math.min(1, moved * 26);
      u.uAdd.value.set(tint[0] * amount, tint[1] * amount, tint[2] * amount);
      pass(carryM, ink[1]);
      ink = [ink[1], ink[0]];
    },
    dispose() {
      all.forEach((t) => t.dispose());
      [carryM, divM, relaxM, evenM].forEach((m) => m.dispose());
    },
  };
}
