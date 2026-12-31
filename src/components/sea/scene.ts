import {
  BufferAttribute, BufferGeometry, DataTexture, DataUtils, DoubleSide, HalfFloatType, LinearFilter, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, Points,
  RGBAFormat, Scene as ThreeScene, ShaderMaterial, Vector2, Vector4, WebGLRenderer, type IUniform,
} from "three";
import type { Scene } from "@/components/ui/Stage";
import { createLens } from "@/components/real/lens";
import { loadSkies, skyFrag, skyVert } from "@/components/real/sky";
import { createWater } from "@/components/real/water";
import { damp } from "@/lib/motion";
import { room } from "@/lib/room";
import { boatGeometry, boatMaterial, pageTexture } from "./boat";
import { MOMENTS, PROFILE, seaFrag, seaVert, sprayFrag, sprayVert, washGlsl, waveFrag, waveVert } from "./shaders";
import { sea } from "./state";
import { swellAt } from "./swell";

/**
 * Cross-sections of the wave for a height of 1, from the hill far out to the
 * moment the lip lands. Positive x is towards the viewer. Point n is always the
 * same piece of water: 0 the foot, 6 the face, 10 the tip of the lip, 16 the back.
 */
const LIFE = [
  [[2.6, 0], [1.9, 0.04], [1.45, 0.13], [1.12, 0.27], [0.88, 0.43], [0.68, 0.6], [0.5, 0.75], [0.35, 0.87], [0.2, 0.95], [0.05, 0.99], [-0.12, 1], [-0.35, 0.96], [-0.7, 0.83], [-1.2, 0.6], [-1.9, 0.32], [-2.8, 0.1], [-4, 0]],
  [[2.5, 0], [1.7, 0.03], [1.15, 0.09], [0.78, 0.2], [0.55, 0.36], [0.42, 0.55], [0.36, 0.73], [0.36, 0.87], [0.35, 0.95], [0.29, 1.0], [0.17, 1.03], [-0.05, 1.01], [-0.4, 0.9], [-0.95, 0.66], [-1.8, 0.35], [-2.8, 0.1], [-4, 0]],
  [[2.4, 0], [1.5, 0.02], [0.9, 0.08], [0.5, 0.21], [0.3, 0.4], [0.24, 0.6], [0.28, 0.77], [0.42, 0.89], [0.58, 0.93], [0.71, 0.91], [0.76, 0.90], [0.70, 0.99], [0.45, 1.07], [0, 1.06], [-0.9, 0.75], [-2.4, 0.2], [-4, 0]],
  [[2.4, 0], [1.4, 0.02], [0.75, 0.09], [0.38, 0.24], [0.2, 0.44], [0.16, 0.64], [0.28, 0.82], [0.52, 0.93], [0.8, 0.9], [1.0, 0.76], [1.07, 0.7], [1.06, 0.84], [0.84, 1.03], [0.38, 1.12], [-0.4, 0.93], [-1.8, 0.4], [-4, 0]],
  [[2.4, 0], [1.5, 0.01], [0.8, 0.05], [0.36, 0.2], [0.16, 0.42], [0.14, 0.64], [0.3, 0.84], [0.6, 0.95], [0.95, 0.88], [1.25, 0.62], [1.38, 0.43], [1.41, 0.62], [1.2, 0.9], [0.7, 1.08], [-0.3, 0.95], [-2, 0.3], [-4, 0]],
];

const curve = (a: number, b: number, c: number, d: number, f: number) =>
  0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3);

/** Smooths the cross-sections along their length and through time. Holds x, y and the distance along the water. */
function shapeTexture() {
  const data = new Uint16Array(PROFILE * MOMENTS * 4), plain = new Float32Array(PROFILE * MOMENTS * 2);
  const clamp = (v: number, top: number) => Math.max(0, Math.min(top, v));
  for (let m = 0; m < MOMENTS; m++) {
    const w = (m / (MOMENTS - 1)) * (LIFE.length - 1), k = Math.min(Math.floor(w), LIFE.length - 2);
    const points = LIFE[0].map((_, i) => [0, 1].map((n) => {
      const at = (j: number) => LIFE[clamp(j, LIFE.length - 1)][i][n];
      return curve(at(k - 1), at(k), at(k + 1), at(k + 2), w - k);
    }));
    let long = 0, px = 0, py = 0;
    for (let i = 0; i < PROFILE; i++) {
      const t = (i / (PROFILE - 1)) * (points.length - 1), j = Math.min(Math.floor(t), points.length - 2);
      const [x, y] = [0, 1].map((n) => {
        const at = (q: number) => points[clamp(q, points.length - 1)][n];
        return curve(at(j - 1), at(j), at(j + 1), at(j + 2), t - j);
      });
      if (i) long += Math.hypot(x - px, y - py);
      px = x;
      py = y;
      plain.set([x, y], (m * PROFILE + i) * 2);
      data.set([x, y, long, 0].map((v) => DataUtils.toHalfFloat(v)), (m * PROFILE + i) * 4);
    }
  }
  const texture = new DataTexture(data, PROFILE, MOMENTS, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return { texture, plain };
}

const ease = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

export async function createSea(canvas: HTMLCanvasElement): Promise<Scene> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  // Reading shader logs blocks the page for up to half a second.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const skies = await loadSkies();
  const water = createWater(renderer), page = pageTexture(), profile = shapeTexture();
  const scene = new ThreeScene();
  const camera = new PerspectiveCamera(42, 1, 0.05, 1200);
  const shared: Record<string, IUniform> = {
    ...skies.uniforms, ...water.uniforms,
    uTime: { value: 0 }, uLight: { value: 0 }, uRes: { value: new Vector2(1, 1) }, uUnproject: { value: new Matrix4() },
    uHigh: { value: 0 }, uFront: { value: -40 }, uAge: { value: 0 }, uWash: { value: 0 }, uTall: { value: 1 }, uBoat: { value: new Vector4() },
    uShape: { value: profile.texture }, uExposure: { value: 1 },
  };
  const lens = createLens(renderer, shared, washGlsl);

  const full = new PlaneGeometry(2, 2);
  const sky = new Mesh(full, new ShaderMaterial({ vertexShader: skyVert, fragmentShader: skyFrag, uniforms: shared, depthWrite: false }));

  // Open water: rows close together near the viewer and far apart at the horizon.
  const open = new PlaneGeometry(1, 1, 200, 240);
  const pos = open.attributes.position as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const k = 0.5 - pos.getY(i), z = 6.5 - 26 * k - 900 * k ** 5;
    pos.setXYZ(i, pos.getX(i) * (18 + (6.5 - z) * 2.4), 0, z);
  }
  const ocean = new Mesh(open, new ShaderMaterial({ vertexShader: seaVert, fragmentShader: seaFrag, side: DoubleSide, uniforms: shared }));

  const COLS = 260;
  const wall = new PlaneGeometry(1, 1, COLS, PROFILE - 1);
  const wp = wall.attributes.position as BufferAttribute;
  for (let i = 0; i < wp.count; i++) {
    // Detail in the middle, reach at the sides: the ends must stay out of sight even far away.
    const u = ((i % (COLS + 1)) / COLS) * 2 - 1;
    wp.setXYZ(i, u * 17 + u ** 3 * 52, Math.floor(i / (COLS + 1)) / (PROFILE - 1), 0);
  }
  const great = new Mesh(wall, new ShaderMaterial({ vertexShader: waveVert, fragmentShader: waveFrag, side: DoubleSide, uniforms: shared }));

  const drops = new BufferGeometry();
  const DROPS = window.matchMedia("(pointer: coarse)").matches ? 1400 : 3600;
  drops.setAttribute("position", new BufferAttribute(new Float32Array(DROPS * 3), 3));
  drops.setAttribute("aSeed", new BufferAttribute(Float32Array.from({ length: DROPS * 4 }, () => Math.random()), 4));
  const spray = new Points(drops, new ShaderMaterial({ vertexShader: sprayVert, fragmentShader: sprayFrag, uniforms: shared, transparent: true, depthWrite: false }));
  spray.renderOrder = 2;

  const paper = boatGeometry();
  const boat = new Mesh(paper, boatMaterial(shared, page));
  boat.scale.setScalar(0.62);
  boat.rotation.order = "YXZ";

  for (const m of [sky, ocean, great, spray, boat]) { m.frustumCulled = false; scene.add(m); }
  await Promise.all([renderer.compileAsync(scene, camera), lens.ready()]);

  /** Height of the great wave's face above the sea at the boat, read from the same cross-section the shader uses. */
  const faceAt = (x: number, z: number, high: number, front: number, age: number) => {
    const local = Math.max(0, Math.min(1, age * 1.42 - 0.2 - (0.5 - x * 0.03) * 0.24 + Math.sin(x * 0.43 + 1) * 0.035));
    const m = Math.round(local * (MOMENTS - 1)) * PROFILE, tall = high * (0.8 + 0.2 * Math.cos((x - 1.5) * 0.13));
    const base = front + Math.sin(x * 0.22) * 0.9 - x * x * 0.006;
    for (let i = 1; i < PROFILE * 0.45; i++) {
      const za = base + profile.plain[(m + i) * 2] * tall * 0.95;
      if (za <= z) {
        const zb = base + profile.plain[(m + i - 1) * 2] * tall * 0.95, f = Math.min(1, (z - za) / Math.max(zb - za, 1e-4));
        // Out in front of the wave there is only the swell.
        if (i === 1 && z > zb) return 0;
        return (profile.plain[(m + i) * 2 + 1] * (1 - f) + profile.plain[(m + i - 1) * 2 + 1] * f) * tall;
      }
    }
    return 0;
  };

  let at = 0, speed = 0, lookX = 0, wide = true, y = 0, pitch = 0, roll = 0;
  return {
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      renderer.getDrawingBufferSize(shared.uRes.value);
      lens.resize(shared.uRes.value.x, shared.uRes.value.y);
      camera.aspect = w / h;
      wide = w / h > 1;
      camera.fov = wide ? 42 : 56;
      camera.updateProjectionMatrix();
      shared.uTall.value = (shared.uRes.value.y * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    },
    frame(time, dt, still) {
      // A heavy spring follows the scroll, so the wave has weight and never moves in steps.
      if (still) at = 0.3;
      else {
        for (let i = 0; i < 2; i++) {
          speed += ((sea.at - at) * 26 - speed * 10.2) * (dt / 2);
          at += speed * (dt / 2);
        }
        at = Math.max(0, Math.min(1, at));
      }
      const t = still ? 4 : time % 3600;
      const rise = ease(0.04, 0.66, at), over = ease(0.76, 1, at);
      const high = rise * 5.6, front = -52 + ease(0.0, 0.86, at) * 47 + over * 3.6;
      shared.uTime.value = t;
      shared.uGrain.value = still ? 0 : time % 7;
      shared.uLight.value = room.light;
      shared.uHigh.value = high;
      shared.uFront.value = front;
      // It keeps breathing when the visitor stops scrolling.
      shared.uAge.value = Math.min(1, ease(0.36, 0.92, at) + (still ? 0 : Math.sin(t * 0.5) * 0.012 * rise));
      shared.uWash.value = still ? 0 : ease(0.82, 1, at);
      shared.uWet.value = still ? 0 : ease(0.70, 0.86, at);
      shared.uExposure.value = 0.80 + room.light * 0.14;
      great.visible = spray.visible = rise > 0.004;

      // The boat rides whatever comes: the swell first, then the face of the wave.
      const x = wide ? 1.5 : 0.5, z = 1.0, e = 0.45;
      const water_ = (bx: number, bz: number) => {
        const f = high > 0.05 ? faceAt(bx, bz, high, front, shared.uAge.value) : 0;
        return swellAt(bx, bz, t) * (1 - Math.min(1, f / 1.2)) + f;
      };
      const to = water_(x, z), dz = (water_(x, z + e) - water_(x, z - e)) / (2 * e), dx = (water_(x + e, z) - water_(x - e, z)) / (2 * e);
      const k = still ? 1 : 1 - Math.exp(-9 * dt);
      y += (to - y) * k;
      pitch += (Math.atan(-dz) - pitch) * k * 0.8;
      roll += (Math.atan(dx) - roll) * k * 0.8;
      shared.uBoat.value.set(x, y, z, 0);
      boat.position.set(x, y + 0.02, z);
      boat.rotation.set(pitch * -0.8 + Math.sin(t * 1.3) * 0.03, 0.45 + Math.sin(t * 0.3) * 0.14 + Math.sin(t * 0.73) * 0.05, roll + Math.sin(t * 1.7) * 0.025);

      lookX = still ? 0 : damp(lookX, room.x / innerWidth - 0.5, 2.5, dt);
      // Held by hand: slow drift, and a shudder when the wave arrives.
      const drift = still ? 0 : 1, shake = still ? 0 : over * 0.035;
      camera.position.set(
        lookX * 0.8 + Math.sin(t * 0.31) * 0.05 * drift + (Math.sin(t * 23) + Math.sin(t * 37.3)) * shake,
        1.16 + (Math.sin(t * 0.7) * 0.045 + Math.sin(t * 1.13) * 0.015) * drift - rise * 0.2 + Math.sin(t * 29) * shake,
        6.4 + rise * 0.5,
      );
      camera.lookAt(lookX * 1.6, 1.2 + rise * 1.25, -6);
      camera.rotateZ((Math.sin(t * 0.43) * 0.006 + lookX * 0.01) * drift);
      camera.updateMatrixWorld();
      shared.uUnproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);

      water.step(t);
      sky.visible = ocean.visible = false;
      lens.reflect(scene, camera, Math.max(-0.1, y - 0.02));
      sky.visible = ocean.visible = true;
      lens.shoot(scene, camera);
    },
    dispose() {
      [full, open, wall, drops, paper, page, profile.texture, skies, water, lens].forEach((g) => g.dispose());
      [sky, ocean, great, spray, boat].forEach((m) => (m.material as ShaderMaterial).dispose());
      renderer.dispose();
    },
  };
}
