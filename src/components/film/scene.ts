import {
  CanvasTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, PlaneGeometry,
  Scene as ThreeScene, ShaderMaterial, Vector2, Vector3, WebGLRenderer,
} from "three";
import type { Scene } from "@/components/ui/Stage";
import { film } from "./state";
import type { Project } from "@/content/site";
import { breathe, damp } from "@/lib/motion";
import { drawPhotogram } from "@/lib/photogram";
import { room } from "@/lib/room";
import { plain, isTodo } from "@/lib/todo";
import { paletteGlsl } from "@/lib/palette";

/** One frame of 35 mm film, in world units: the pitch and the full film height. */
const PITCH = 3.2;
const HEIGHT = 2.9;
const PIC = { w: 3, h: 2 };
/** Texture size of a project picture. */
const PX = { w: 1200, h: 800 };
/** The film is a loop: this many frames repeat past each end, enough for any window. */
const SPARE = 5;

const vert = /* glsl */ `
uniform float uStart;
uniform float uScroll;
uniform float uSpeed;
uniform float uTime;
varying vec2 vUv;
varying float vS;
varying float vSlope;
void main() {
  vUv = uv;
  float s = position.x + uStart - uScroll;
  vS = s;
  vec3 p = vec3(s, position.y, 0.0);
  // A long, shallow bow that brings both ends towards the viewer, with a slow swell along it.
  float bow = s * s / (s * s + 14.0);
  float swell = 0.07 + abs(uSpeed) * 0.07;
  float phase = s * 1.15 - uTime * 0.7;
  p.z = bow * 0.4 + sin(phase) * swell;
  // Winding leans the film into the direction of travel.
  p.z += position.y * uSpeed * 0.16;
  p.y += sin(s * 0.8 + uTime * 0.55) * 0.03;
  vSlope = cos(phase) * swell * 1.15;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const frag = /* glsl */ `
precision highp float;
uniform sampler2D uPic;
uniform sampler2D uEdge;
uniform float uLight;
uniform float uTime;
uniform float uSpeed;
uniform vec2 uBeam;
uniform float uBeamR;
${paletteGlsl}
varying vec2 vUv;
varying float vS;
varying float vSlope;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
vec3 safelight(float l) {
  vec3 c = mix(n_deep * 0.8, vec3(0.62, 0.20, 0.34), smoothstep(0.0, 0.5, l));
  return mix(c, n_persimmon, smoothstep(0.42, 0.85, l));
}
// The pictures were printed in red and cream. Regrade them to this room's inks.
vec3 grade(vec3 c) {
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  vec3 grey = mix(n_deep * 0.55, vec3(0.98, 0.99, 0.88), smoothstep(0.02, 0.95, l));
  return mix(grey, mix(n_persimmon, n_wasabi, smoothstep(0.5, 0.75, l)) * min(1.0, c.r * 1.15), smoothstep(0.18, 0.55, sat));
}

void main() {
  vec2 q = (vUv - 0.5) * vec2(${PITCH.toFixed(2)}, ${HEIGHT.toFixed(2)});

  // Sprocket holes: ten to a frame, punched right through.
  float pitch = ${(PITCH / 10).toFixed(3)};
  vec2 hole = vec2(mod(q.x, pitch) - pitch * 0.5, abs(q.y) - 1.235);
  float punched = box(hole, vec2(0.075, 0.085), 0.03);
  float px = length(fwidth(q)) * 0.7;
  // Edges are smoothed here, which is far cheaper than antialiasing the whole canvas.
  float alpha = smoothstep(-px, px, punched) * smoothstep(0.0, px * 2.0, ${(HEIGHT / 2).toFixed(2)} - abs(q.y));
  if (alpha < 0.01) discard;

  vec2 pq = q / vec2(${PIC.w.toFixed(1)}, ${PIC.h.toFixed(1)}) + 0.5;
  float inPic = 1.0 - smoothstep(-px, px, box(q, vec2(${(PIC.w / 2).toFixed(1)}, ${(PIC.h / 2).toFixed(1)}), 0.0));

  // Fast winding splits the picture.
  float split = uSpeed * 0.02;
  vec3 pic = vec3(texture2D(uPic, pq + vec2(split, 0.0)).r, texture2D(uPic, pq).g, texture2D(uPic, pq - vec2(split, 0.0)).b);
  float lum = dot(pic, vec3(0.3, 0.59, 0.11));

  float gate = 1.0 - smoothstep(1.4, 1.8, abs(vS));
  float beam = 1.0 - smoothstep(uBeamR * 0.75, uBeamR, length(gl_FragCoord.xy - uBeam));
  float lit = max(gate, beam);

  // Negative under the safelight, positive where white light goes through.
  vec3 neg = safelight(pow(1.0 - lum, 1.5) * 0.62);
  vec3 col = mix(neg, grade(pic), lit);

  vec3 base = mix(n_deep * 0.85, n_deep * 0.7 + 0.02, lit * 0.6);
  float edge = texture2D(uEdge, vUv).r;
  base = mix(base, mix(n_persimmon, n_wasabi, lit), edge);
  col = mix(base, col, inPic);

  // Gloss that travels with the swell, and a falloff towards the edges of the screen.
  float gloss = pow(max(0.0, 1.0 - abs(vSlope - 0.05) * 14.0), 2.0) * (1.0 - gate * 0.7);
  col += gloss * mix(vec3(0.11, 0.05, 0.07), vec3(0.08), uLight);
  col *= mix(1.0, 0.45, smoothstep(2.0, 7.0, abs(vS)));

  col += (hash(gl_FragCoord.xy + fract(uTime) * 53.0) - 0.5) * 0.05;
  gl_FragColor = vec4(col, alpha);
}`;

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  // Mipmaps keep fine detail from shimmering while the film moves.
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 4;
  return t;
}

/** The finished picture, or null when there is none to show. */
async function loadPicture(src?: string) {
  if (!src) return null;
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img, () => null);
}

export async function createFilm(canvas: HTMLCanvasElement, projects: Project[]): Promise<Scene> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true });
  // Reading shader logs blocks the page for up to half a second.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const scene = new ThreeScene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 50);
  const strip = new Group();
  scene.add(strip);

  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-anybody").trim() || "sans-serif";
  const shared = {
    uScroll: { value: 0 }, uSpeed: { value: 0 }, uTime: { value: 0 }, uLight: { value: 0 },
    uBeam: { value: new Vector2(-9999, -9999) }, uBeamR: { value: 150 },
  };
  const geometry = new PlaneGeometry(PITCH, HEIGHT, 48, 1);
  const materials: ShaderMaterial[] = [];

  // Each project is exposed once, then shared by every frame of the loop that shows it.
  const pictures = projects.map((p) => loadPicture(p.image));
  const exposed: { pic: CanvasTexture; edge: CanvasTexture }[] = [];
  for (const [i, project] of projects.entries()) {
    const img = await pictures[i];
    const pic = canvasTexture(PX.w, PX.h, (c) => {
      if (!img) return drawPhotogram(c, PX.w, PX.h, i + 20);
      const k = Math.max(PX.w / img.width, PX.h / img.height);
      c.drawImage(img, (PX.w - img.width * k) / 2, (PX.h - img.height * k) / 2, img.width * k, img.height * k);
    });
    const edge = canvasTexture(1024, 928, (c) => {
      c.fillStyle = "#000";
      c.fillRect(0, 0, 1024, 928);
      c.fillStyle = "#fff";
      c.font = `700 25px ${family}`;
      c.fillText(String(i + 1), 40, 131);
      c.fillText(isTodo(project.title) ? "Unexposed" : plain(project.title), 100, 131);
      c.fillText(`${i + 1}A`, 560, 131);
      c.fillText("Safelight 5063", 40, 822);
    });
    renderer.initTexture(pic);
    renderer.initTexture(edge);
    exposed.push({ pic, edge });
    await breathe();
  }

  const n = projects.length;
  const frames: { at: number; mesh: Mesh }[] = [];
  for (let i = -SPARE; i < n + SPARE; i++) {
    const { pic, edge } = exposed[((i % n) + n) % n];
    const material = new ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      uniforms: { ...shared, uStart: { value: i * PITCH }, uPic: { value: pic }, uEdge: { value: edge } },
    });
    materials.push(material);
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    strip.add(mesh);
    frames.push({ at: i, mesh });
  }
  await renderer.compileAsync(scene, camera);

  let at = film.at, dprNow = 1, height = 1, width = 1, reach = 3;
  const tilt = new Vector3();

  return {
    resize(w, h, dpr) {
      width = w;
      height = h;
      dprNow = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // The film fills the height, and always runs past both sides.
      const tan = Math.tan((camera.fov * Math.PI) / 360);
      const half = Math.max(1.58, 1.75 / camera.aspect);
      camera.position.z = half / tan;
      film.pitch = (PITCH * h) / (2 * half);
      reach = (half * camera.aspect) / PITCH + 1;
      camera.updateProjectionMatrix();
    },
    frame(time, dt, still) {
      const before = at;
      at = still ? film.at : damp(at, film.at, 7, dt);
      const speed = still ? 0 : Math.max(-1, Math.min(1, ((at - before) / Math.max(dt, 0.001)) * 0.35));
      shared.uScroll.value = at * PITCH;
      shared.uSpeed.value = damp(shared.uSpeed.value, speed, 9, dt);
      for (const f of frames) f.mesh.visible = Math.abs(f.at - at) < reach;
      shared.uTime.value = still ? 0 : time % 1000;
      shared.uLight.value = room.light;
      const r = canvas.getBoundingClientRect();
      shared.uBeam.value.set((room.x - r.left) * dprNow, (height - (room.y - r.top)) * dprNow);
      shared.uBeamR.value = 120 * dprNow;
      if (!still) {
        tilt.x = damp(tilt.x, ((room.y - r.top) / height - 0.5) * 0.08, 4, dt);
        tilt.y = damp(tilt.y, ((room.x - r.left) / width - 0.5) * 0.07, 4, dt);
      }
      strip.rotation.set(tilt.x, tilt.y, 0);
      strip.position.z = -Math.abs(shared.uSpeed.value) * 0.3;
      renderer.render(scene, camera);
    },
    dispose() {
      geometry.dispose();
      materials.forEach((m) => m.dispose());
      exposed.forEach((e) => { e.pic.dispose(); e.edge.dispose(); });
      renderer.dispose();
    },
  };
}
