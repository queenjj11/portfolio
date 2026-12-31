import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide,
  Group, LatheGeometry, LineBasicMaterial, LineSegments, Mesh, PerspectiveCamera, RepeatWrapping,
  Scene as ThreeScene, ShaderMaterial, TorusGeometry, Vector2, WebGLRenderer,
} from "three";
import type { Scene } from "@/components/ui/Stage";
import { lens } from "./state";
import type { SkillGroup } from "@/content/site";
import { breathe, damp } from "@/lib/motion";
import { room } from "@/lib/room";
import { isTodo } from "@/lib/todo";
import { night, paletteGlsl } from "@/lib/palette";


const vert = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const barrelFrag = /* glsl */ `
precision highp float;
uniform sampler2D uText;
uniform float uActive;
uniform float uLight;
${paletteGlsl}
varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  float key = max(dot(n, normalize(vec3(-0.3, 0.9, 0.5))), 0.0);
  float rim = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 2.5);
  float spec = pow(max(dot(reflect(-normalize(vec3(-0.3, 0.9, 0.5)), n), normalize(vV)), 0.0), 18.0);
  // Knurled grip along both edges.
  float grip = step(0.84, abs(vUv.y - 0.5) * 2.0);
  float teeth = mix(1.0, 0.45 + 0.55 * step(0.5, fract(vUv.x * 120.0)), grip);
  vec3 metal = mix(vec3(0.225, 0.075, 0.195), vec3(0.17, 0.065, 0.155), uLight);
  vec3 lamp = mix(n_persimmon, vec3(0.86, 0.66, 0.55), uLight);
  vec3 col = metal * (0.45 + key * 1.5) * teeth + lamp * (rim * 0.4 + spec * 0.6);
  float text = texture2D(uText, vUv).r * (1.0 - grip);
  vec3 ink = mix(n_salmon, vec3(0.86, 0.95, 0.46), uActive);
  col = mix(col, ink * (0.5 + 0.5 * key + 0.35 * uActive), text);
  if (!gl_FrontFacing) col = metal * 0.35 + lamp * rim * 0.25;
  gl_FragColor = vec4(col, 1.0);
}`;

const glassFrag = /* glsl */ `
precision highp float;
${paletteGlsl}
uniform float uActive;
uniform float uLight;
varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  float f = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 2.2);
  float window = smoothstep(0.93, 0.97, dot(reflect(-normalize(vV), n), normalize(vec3(-0.45, 0.75, 0.5))));
  vec3 coat = mix(mix(n_teal, n_wasabi, f), vec3(1.0, 0.78, 0.5), uActive);
  coat = mix(coat, d_teal, uLight * 0.7);
  gl_FragColor = vec4(coat * (0.05 + f * 0.8 + window * 0.9), 0.1 + f * 0.6 + window * 0.7);
}`;

function engraving(group: SkillGroup, family: string) {
  const c = document.createElement("canvas");
  c.width = 4096;
  c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#fff";
  x.textBaseline = "middle";
  const words = [group.name, ...group.skills.filter((s): s is string => !isTodo(s))];
  let size = 118;
  const gap = 90;
  const measure = () => {
    x.font = `700 ${size}px ${family}`;
    return words.reduce((sum, w) => sum + x.measureText(w).width + gap, 0);
  };
  while (measure() > c.width && size > 40) size -= 6;
  // Repeat the engraving a whole number of times, so it closes on itself.
  const run = measure();
  const times = Math.max(1, Math.floor(c.width / run));
  const extra = (c.width - run * times) / (times * words.length);
  let at = gap / 2;
  for (let t = 0; t < times; t++)
    for (const w of words) {
      x.fillText(w, at, 132);
      at += x.measureText(w).width + gap + extra;
    }
  const tex = new CanvasTexture(c);
  tex.wrapS = RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

const RADII = [1.5, 1.72, 1.86, 1.66, 1.42, 1.3];
const RAYS = 9;

export async function createLens(canvas: HTMLCanvasElement, groups: SkillGroup[]): Promise<Scene> {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-anybody").trim() || "sans-serif";
  await document.fonts.load(`700 100px ${family}`).catch(() => {});

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  // Reading shader logs blocks the page for up to half a second.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const scene = new ThreeScene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 80);
  const barrel = new Group();
  scene.add(barrel);
  const trash: { dispose(): void }[] = [];

  const engravings: CanvasTexture[] = [];
  for (const group of groups) {
    const text = engraving(group, family);
    renderer.initTexture(text);
    engravings.push(text);
    await breathe();
  }

  const elements = groups.map((_, i) => {
    const r = RADII[i % RADII.length];
    const holder = new Group();
    const text = engravings[i];
    const uniforms = { uText: { value: text }, uActive: { value: 0 }, uLight: { value: 0 } };
    const metal = new ShaderMaterial({ vertexShader: vert, fragmentShader: barrelFrag, uniforms, side: DoubleSide });
    const tube = new CylinderGeometry(r, r, 0.62, 128, 1, true);
    const lip = new TorusGeometry(r, 0.035, 10, 128);
    const ring = new Mesh(tube, metal);
    holder.add(ring);
    for (const y of [-0.31, 0.31]) {
      const m = new Mesh(lip, metal);
      m.rotation.x = Math.PI / 2;
      m.position.y = y;
      ring.add(m);
    }

    // Alternate converging and diverging glass, as real lenses do.
    const convex = i % 2 === 0;
    const profile: Vector2[] = [];
    const g = r * 0.94;
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      profile.push(new Vector2(t * g, -(convex ? 0.26 * (1 - t * t) + 0.03 : 0.07 + 0.17 * t * t)));
    }
    for (let k = 24; k >= 0; k--) profile.push(new Vector2(profile[k].x, -profile[k].y));
    const glassGeo = new LatheGeometry(profile, 96);
    const glassMat = new ShaderMaterial({
      vertexShader: vert, fragmentShader: glassFrag, uniforms: { uActive: uniforms.uActive, uLight: uniforms.uLight },
      transparent: true, depthWrite: false, side: DoubleSide,
    });
    holder.add(new Mesh(glassGeo, glassMat));
    barrel.add(holder);
    trash.push(text, metal, tube, lip, glassGeo, glassMat);
    return { holder, ring, uniforms, out: 0, r };
  });

  // Rays come in parallel, bend at each element and meet at one point.
  const stops = groups.length + 2;
  const rayPos = new Float32Array(RAYS * (stops - 1) * 6);
  const rayGeo = new BufferGeometry();
  rayGeo.setAttribute("position", new BufferAttribute(rayPos, 3));
  const rayMat = new LineBasicMaterial({ color: night.wasabi, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
  const rays = new LineSegments(rayGeo, rayMat);
  rays.frustumCulled = false;
  barrel.add(rays);
  trash.push(rayGeo, rayMat);

  await renderer.compileAsync(scene, camera);

  const mid = (groups.length - 1) / 2;
  let open = 0, wide = true, spin = 0, tilt = 0;

  return {
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      wide = w / h > 1;
      const half = Math.tan((camera.fov * Math.PI) / 360);
      camera.position.z = Math.max(3.5 / (half * camera.aspect), 3.05 / half);
      camera.updateProjectionMatrix();
    },
    frame(time, dt, still) {
      const go = (from: number, to: number, l: number) => (still ? to : damp(from, to, l, dt));
      open = go(open, lens.open, 5);
      spin = go(spin, lens.spin, 6);
      tilt = go(tilt, lens.tilt, 6);
      const gap = 0.68 + open * (wide ? 0.56 : 0.42);

      const ys = elements.map((e, i) => {
        const on = i === lens.active && open > 0.35 ? 1 : 0;
        e.uniforms.uActive.value = go(e.uniforms.uActive.value, on, 7);
        e.uniforms.uLight.value = room.light;
        e.out = go(e.out, on, 6);
        const y = (mid - i) * gap;
        e.holder.position.y = y;
        e.holder.scale.setScalar(1 + e.out * 0.13);
        if (!still) e.ring.rotation.y = time * (i % 2 ? -0.16 : 0.2) + spin * (1 + i * 0.12);
        return y;
      });

      // Lay the barrel on its side, turned enough to see into the glass.
      const px = still ? 0 : (room.x / innerWidth - 0.5) * 0.3;
      const py = still ? 0 : (room.y / innerHeight - 0.5) * 0.2;
      barrel.rotation.set((wide ? 0.62 : 0.8) + py + tilt, 0, wide ? 0.85 + px * 0.4 : 0.42);

      const line = [ys[0] + 2.4, ...ys, ys[ys.length - 1] - 1.7];
      let o = 0;
      for (let k = 0; k < RAYS; k++) {
        const x0 = (k / (RAYS - 1) - 0.5) * 2;
        const at = (s: number) => {
          if (s === 0) return x0 * 1.15;
          if (s === stops - 1) return 0;
          const t = (s - 1) / (groups.length - 1);
          return x0 * (1.15 - t * 0.55 + Math.sin(t * Math.PI) * 0.14);
        };
        for (let s = 0; s < stops - 1; s++) {
          rayPos.set([at(s), line[s], 0, at(s + 1), line[s + 1], 0], o);
          o += 6;
        }
      }
      rayGeo.attributes.position.needsUpdate = true;
      rayMat.opacity = Math.max(0, open - 0.3) * 1.1 * (1 - room.light * 0.8);
      renderer.render(scene, camera);
    },
    dispose() {
      trash.forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
