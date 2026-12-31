import {
  DepthTexture, DoubleSide, Matrix4, Mesh, NearestFilter, OrthographicCamera, PerspectiveCamera, Quaternion, Scene as ThreeScene, ShaderMaterial,
  UnsignedIntType, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, type BufferGeometry, type IUniform,
} from "three";
import type { Scene } from "@/components/ui/Stage";
import { damp } from "@/lib/motion";
import { rng } from "@/lib/photogram";
import { room } from "@/lib/room";
import { bloom, SPECIES, stalk, type Leaf, type Species } from "./model";
import { floraFrag, headVert, shadeFrag, stalkVert } from "./shaders";

/** Height of the bed in scene units. Everything is placed in these. */
const TALL = 3;
const UP = new Vector3(0, 1, 0);

type Head = { mesh: Mesh<BufferGeometry, ShaderMaterial>; at: number; face: Vector3; size: number; late: number; roll: number };
type Stem = { mesh: Mesh<BufferGeometry, ShaderMaterial>; a: Vector3; b: Vector3; c: Vector3 };
type Plant = {
  x: number; z: number; tall: number; lean: number; stem: Stem; heads: Head[]; late: number; grown: number; bend: number; speed: number;
  beat: number; planted: boolean; still: boolean;
};

/** How each kind stands: its leaves, how tall it is, how large the bloom, and which way it looks. */
const HABIT: Record<Species, { tall: [number, number]; size: number; thick: number; look: [number, number]; cultivars: number[]; leaves: (r: () => number) => Leaf[] }> = {
  stargazer: {
    tall: [1.65, 2.25], size: 0.56, thick: 0.026, look: [0.10, 0.95], cultivars: [0, 0, 1],
    leaves: (r) => Array.from({ length: 13 }, (_, i) => ({ at: 0.10 + i * 0.060, phi: i * 2.4 + r(), long: 0.52 - i * 0.016 + r() * 0.12, wide: 0.050, arch: 0.75 + r() * 0.4, rise: 0.75 })),
  },
  hibiscus: {
    tall: [1.25, 1.85], size: 0.58, thick: 0.024, look: [0.22, 0.95], cultivars: [0, 1, 0, 2],
    leaves: (r) => Array.from({ length: 9 }, (_, i) => ({ at: 0.10 + i * 0.066, phi: i * 2.4 + r(), long: 0.44 + r() * 0.12, wide: 0.150, arch: 0.6 + r() * 0.3, rise: 0.80 })),
  },
  calla: {
    tall: [1.25, 1.72], size: 0.66, thick: 0.034, look: [0.80, 0.42], cultivars: [0, 1, 0],
    leaves: (r) => Array.from({ length: 4 }, (_, i) => ({ at: 0.02 + i * 0.02, phi: i * 1.7 + r(), long: 1.05 + r() * 0.3, wide: 0.20, arch: 0.62 + r() * 0.3, rise: 0.22 })),
  },
  lotus: {
    tall: [1.10, 1.60], size: 0.66, thick: 0.028, look: [0.62, 0.62], cultivars: [0, 1],
    leaves: (r) => Array.from({ length: 3 }, (_, i) => ({ at: 0.02, phi: i * 2.1 + r(), long: 0.85, wide: 0.24, arch: 0.85, rise: 0.40 })),
  },
  paradise: {
    tall: [1.80, 2.35], size: 0.78, thick: 0.034, look: [1, 0], cultivars: [0],
    leaves: (r) => Array.from({ length: 5 }, (_, i) => ({ at: 0.02, phi: i * 1.26 + r() * 0.6, long: 1.45 + r() * 0.35, wide: 0.19, arch: 0.38 + r() * 0.3, rise: 0.12 })),
  },
  orchid: {
    tall: [1.70, 2.15], size: 0.40, thick: 0.016, look: [0.05, 1], cultivars: [0, 1],
    leaves: (r) => Array.from({ length: 5 }, (_, i) => ({ at: 0.01, phi: i * 1.26 + r(), long: 0.62, wide: 0.12, arch: 1.1, rise: 0.55 })),
  },
};

export type Bed = Scene & { plant(x: number, y: number): void };

export async function createBed(canvas: HTMLCanvasElement, seed: number): Promise<Bed> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  // Reading shader logs blocks the page for up to half a second.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.setClearColor(0, 0);
  const small = window.matchMedia("(pointer: coarse)").matches, quality = small ? 0.72 : 1;
  const scene = new ThreeScene(), camera = new PerspectiveCamera(19, 1, 1, 30);
  camera.position.set(0, TALL / 2 + 0.25, 9.2);
  camera.lookAt(0, TALL / 2, 0);

  // The low sun behind the bed, and the shadows it throws.
  const sun = new OrthographicCamera(-4.5, 4.5, 2.6, -2.2, 0.1, 16), SHADE = small ? 1024 : 2048;
  sun.position.set(-0.46, 0.62, -0.42).normalize().multiplyScalar(8).add(new Vector3(0, TALL / 2, 0));
  sun.lookAt(0, TALL / 2, 0);
  sun.updateMatrixWorld();
  const shade = new WebGLRenderTarget(SHADE, SHADE / 2, { depthTexture: new DepthTexture(SHADE, SHADE / 2, UnsignedIntType), minFilter: NearestFilter, magFilter: NearestFilter });
  const shared: Record<string, IUniform> = {
    uLight: { value: 0 }, uTime: { value: 0 }, uLamp: { value: new Vector4(0, 0, 0.9, 0) }, uShade: { value: shade.depthTexture },
    uShadeAt: { value: new Matrix4() },
  };

  const r = rng(seed), trash: { dispose(): void }[] = [shade, shade.depthTexture!];
  const shapes = new Map<Species, BufferGeometry>();
  const shapeOf = (kind: Species) => {
    let g = shapes.get(kind);
    if (!g) {
      shapes.set(kind, (g = bloom(kind, quality)));
      trash.push(g);
    }
    return g;
  };
  /** One mesh with two materials: what the visitor sees, and what the sun sees. */
  const pair = (geometry: BufferGeometry, vertexShader: string, own: Record<string, IUniform>) => {
    const uniforms = { ...shared, ...own };
    const material = new ShaderMaterial({ vertexShader, fragmentShader: floraFrag, uniforms, side: DoubleSide });
    const mesh = new Mesh(geometry, material);
    mesh.userData = { seen: material, dark: new ShaderMaterial({ vertexShader, fragmentShader: shadeFrag, uniforms, side: DoubleSide, colorWrite: false }) };
    mesh.frustumCulled = false;
    trash.push(material, mesh.userData.dark);
    scene.add(mesh);
    return mesh;
  };
  const stemOf = (leaves: Leaf[], thick: number, n: number): Stem => {
    const a = new Vector3(), b = new Vector3(), c = new Vector3(), g = stalk(leaves, thick, n);
    trash.push(g);
    return { a, b, c, mesh: pair(g, stalkVert, { uA: { value: a }, uB: { value: b }, uC: { value: c }, uGrow: { value: 0 }, uVary: { value: 0 } }) };
  };

  const plants: Plant[] = [];
  const grow = (kind: Species, x: number, z: number, planted: boolean, n: number): Plant => {
    const h = HABIT[kind], vary = h.cultivars[Math.floor(r() * h.cultivars.length)], side = r() < 0.5 ? -1 : 1;
    const heads: Head[] = [];
    const head = (at: number, size: number, late: number, turn: number) => {
      const face = kind === "paradise" ? new Vector3(side, 0, 0.25) : new Vector3(turn, h.look[0], h.look[1]).normalize();
      heads.push({ mesh: pair(shapeOf(kind), headVert, { uMix: { value: new Vector4(1, 0, 0, 0) }, uVary: { value: vary } }), at, face, size: size * h.size, late, roll: r() * 6.28 });
    };
    if (kind === "orchid") for (let i = 0; i < 6; i++) head(0.50 + i * 0.10, 1 - i * 0.075, i * 0.09, (i % 2 ? 0.45 : -0.30) + r() * 0.2);
    else head(1, 0.92 + r() * 0.2, 0, (r() - 0.5) * 1.0);
    const plant: Plant = {
      x, z, tall: h.tall[0] + r() * (h.tall[1] - h.tall[0]), lean: kind === "orchid" ? side * 0.95 : (r() - 0.5) * 0.55, stem: stemOf(h.leaves(r), h.thick, n),
      heads, late: planted ? 0 : r() * 0.42, grown: 0, bend: 0, speed: 0, beat: r() * 10, planted, still: false,
    };
    plants.push(plant);
    return plant;
  };

  const count = small ? 5 : 8, first = Math.floor(r() * SPECIES.length);
  for (let i = 0; i < count; i++) {
    // Tall ones stand at the back.
    const kind = SPECIES[(first + i * (seed % 2 ? 1 : 5)) % SPECIES.length], back = HABIT[kind].tall[0] > 1.6;
    grow(kind, (i + 0.5 + (r() - 0.5) * 0.35) / count, back ? -0.55 - r() * 0.35 : 0.05 + r() * 0.55, false, seed * 40 + i);
    await new Promise((done) => setTimeout(done, 0));
  }
  await renderer.compileAsync(scene, camera);

  const q = new Quaternion(), spin = new Quaternion(), tip = new Vector3(), dir = new Vector3(), tmp = new Vector3();
  let wide = TALL, w = 1, h = 1, lastX = room.x, box = canvas.getBoundingClientRect(), next = 0;
  const weights = (v: Vector4, open: number) => {
    // A smooth path through the four stages.
    const k = Math.max(0, Math.min(2.9999, open * 3)), i = Math.floor(k), f = k - i, a = [0, 0, 0, 0];
    const put = (j: number, x: number) => { a[Math.max(0, Math.min(3, j))] += x; };
    put(i - 1, 0.5 * (-f + 2 * f * f - f ** 3)); put(i, 0.5 * (2 - 5 * f * f + 3 * f ** 3)); put(i + 1, 0.5 * (f + 4 * f * f - 3 * f ** 3)); put(i + 2, 0.5 * (-f * f + f ** 3));
    v.fromArray(a);
  };

  return {
    resize(width, height, dpr) {
      w = width;
      h = height;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = (Math.atan(TALL / 2 / 9.2) * 360) / Math.PI;
      camera.updateProjectionMatrix();
      wide = TALL * camera.aspect;
      sun.left = -wide * 0.62 - 1;
      sun.right = wide * 0.62 + 1;
      sun.updateProjectionMatrix();
      shared.uShadeAt.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
    },
    plant(px, py) {
      const kind = SPECIES[next++ % SPECIES.length], extra = plants.filter((p) => p.planted);
      if (extra.length > 5) {
        const [old] = extra;
        plants.splice(plants.indexOf(old), 1);
        for (const m of [old.stem.mesh, ...old.heads.map((d) => d.mesh)]) {
          scene.remove(m);
          m.userData.seen.dispose();
          m.userData.dark.dispose();
        }
        old.stem.mesh.geometry.dispose();
      }
      const p = grow(kind, px, 0.75, true, 900 + next);
      p.tall = Math.max(0.8, Math.min(2.5, (1 - py) * TALL));
    },
    frame(time, dt, still) {
      box = canvas.getBoundingClientRect();
      const reach = still ? 1 : (innerHeight - box.top) / (box.height + innerHeight * 0.18);
      const mx = ((room.x - box.left) / w - 0.5) * wide, my = (1 - (room.y - box.top) / h) * TALL;
      const push = Math.max(-60, Math.min(60, room.x - lastX));
      lastX = room.x;
      shared.uTime.value = time;
      shared.uLight.value = room.light;
      const over = !small && !still && my > -0.4 && my < TALL + 0.6 && Math.abs(mx) < wide / 2 + 0.6;
      const lamp = shared.uLamp.value as Vector4;
      lamp.set(mx, my, 0.95, damp(lamp.w, over ? 1.25 : 0, 5, dt));

      for (const p of plants) {
        const to = p.planted ? 1 : Math.max(0, Math.min(1, (reach - p.late * 0.55) / 0.72));
        // Flowers grow with the scroll but do not shrink back.
        if (to > p.grown) p.grown = still ? to : damp(p.grown, to, p.planted ? 0.9 : 1.5, dt);
        const x = (p.x - 0.5) * wide * 0.86, tall = p.tall, t = still ? 0 : time;
        const away = Math.abs(mx - x - p.bend * tall * 0.6);
        if (away < 0.45 && my < tall + 0.4 && my > 0) p.speed += push * 0.022 * (1 - away / 0.45);
        p.speed += (-p.bend * 30 - p.speed * 2.6) * dt;
        p.bend = Math.max(-0.6, Math.min(0.6, p.bend + p.speed * dt));
        // Wind: slow gusts that cross the bed, and a small tremble of its own.
        const gust = still ? 0 : (Math.sin(t * 0.55 - x * 0.7) * 0.5 + Math.sin(t * 0.23 + p.beat) * 0.5) * 0.050 + Math.sin(t * 1.9 + p.beat * 3) * 0.010;
        const off = p.lean * 0.42 + (p.bend + gust) * tall;
        const { a, b, c, mesh } = p.stem;
        a.set(x, -0.12, p.z);
        b.set(x - off * 0.12 + p.lean * -0.10, tall * 0.62, p.z);
        if (p.heads.length > 1) c.set(x + p.lean * 0.95 + (p.bend + gust) * tall, tall * 0.80, p.z + 0.22);
        else c.set(x + off, tall, p.z + 0.07);
        const stem = Math.min(1, p.grown / 0.66);
        const g = 1 - (1 - stem) ** 1.6;
        mesh.material.uniforms.uGrow.value = g;
        mesh.visible = p.grown > 0.004;
        const along = (v: Vector3, k: number) => v.copy(a).lerp(b, k).lerp(tmp.copy(b).lerp(c, k), k);
        for (const d of p.heads) {
          const k = Math.min(d.at * 1, g), born = Math.max(0, Math.min(1, (p.grown - 0.30 * d.at - d.late * 0.25) / (0.70 - d.late * 0.25)));
          along(tip, k);
          along(dir, Math.max(0, k - 0.04)).sub(tip).negate().normalize();
          const open = still ? 1 : born * born * (3 - 2 * born);
          // Buds point up the stem; as they open they turn to look out.
          dir.lerp(d.face, Math.min(1, open * 1.15)).normalize();
          dir.x += (p.bend * 0.8 + gust * 1.2) * open;
          q.setFromUnitVectors(UP, dir.normalize());
          if (p.heads.length > 1) spin.setFromAxisAngle(UP, 0);
          else if (d.face.y === 0) spin.setFromAxisAngle(UP, 0);
          else spin.setFromAxisAngle(UP, d.roll);
          d.mesh.quaternion.copy(q).multiply(spin);
          if (d.face.z === 0.25) d.mesh.rotation.set(0, d.face.x > 0 ? -0.35 : Math.PI + 0.35, (0.16 + p.bend * 0.5 + gust) * 1);
          d.mesh.position.copy(tip);
          d.mesh.scale.setScalar(d.size * (0.16 + 0.84 * Math.min(1, born * 1.25)));
          d.mesh.visible = p.grown > 0.16 * d.at;
          weights(d.mesh.material.uniforms.uMix.value, open);
        }
      }

      for (const m of scene.children as Mesh[]) m.material = m.userData.dark;
      renderer.setRenderTarget(shade);
      renderer.clear();
      renderer.render(scene, sun);
      renderer.setRenderTarget(null);
      for (const m of scene.children as Mesh[]) m.material = m.userData.seen;
      renderer.render(scene, camera);
    },
    dispose() {
      trash.forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
