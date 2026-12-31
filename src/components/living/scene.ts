import {
  InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OrthographicCamera, PlaneGeometry, Scene as ThreeScene,
  ShaderMaterial, Vector2, WebGLRenderer,
} from "three";
import type { Scene } from "@/components/ui/Stage";
import { quadVert } from "@/components/hero/shaders";
import { damp } from "@/lib/motion";
import { room } from "@/lib/room";
import { drawCode } from "./code";
import { createFluid } from "./fluid";
import { driftFrag, driftVert, MOODS, waterFrag, type Mood } from "./shaders";

/** How things drift in each mood: fall in px/s, sideways wind in px/s, and whether they are bubbles. */
const AIR: Record<Mood, { fall: number; wind: number; amount: number }> = {
  pond: { fall: 9, wind: 16, amount: 0.7 },
  fall: { fall: 150, wind: 4, amount: 0.5 },
  wind: { fall: 34, wind: 95, amount: 1 },
  deep: { fall: -46, wind: 5, amount: 0.8 },
  shore: { fall: 22, wind: 46, amount: 0.55 },
};

export async function createLiving(canvas: HTMLCanvasElement): Promise<Scene> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false });
  // Reading shader logs blocks the page for up to half a second.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.autoClear = false;
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const scene = new ThreeScene();
  scene.add(quad);

  const code = drawCode();
  renderer.initTexture(code);
  const fluid = createFluid(renderer, quad, scene, camera);
  const water = new ShaderMaterial({
    vertexShader: quadVert,
    fragmentShader: waterFrag,
    uniforms: {
      uInk: { value: null }, uVel: { value: null }, uCode: { value: code }, uMood: { value: 0 }, uTime: { value: 0 },
      uAspect: { value: 1 }, uLight: { value: 0 }, uScroll: { value: 0 }, uCols: { value: 60 }, uRows: { value: 30 },
      uEdge: { value: new Vector2(1, 0) }, uBeam: { value: new Vector2(0.5, 0.5) }, uPresence: { value: 0 },
    },
  });

  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const COUNT = coarse ? 18 : 40;
  const place = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4);
  const turn = new InstancedBufferAttribute(new Float32Array(COUNT * 3), 3);
  const bits = Array.from({ length: COUNT }, (_, i) => {
    const depth = ((i * 0.618) % 1);
    return {
      x: Math.random(), y: Math.random(), vx: 0, vy: 0, depth, size: 9 + depth * depth * 34,
      spin: Math.random() * 6, tumble: Math.random() * 6, rate: 0.5 + Math.random(), kind: i % 5 === 0 ? 1 : i % 5 < 3 ? 2 : 0,
    };
  });
  const flat = new PlaneGeometry(1, 1);
  const cloud = new InstancedBufferGeometry();
  cloud.index = flat.index;
  cloud.setAttribute("position", flat.attributes.position);
  cloud.setAttribute("aPlace", place);
  cloud.setAttribute("aTurn", turn);
  const drift = new ShaderMaterial({
    vertexShader: driftVert, fragmentShader: driftFrag, transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uSize: { value: new Vector2(1, 1) }, uBubble: { value: 0 }, uLight: { value: 0 }, uFade: { value: 1 } },
  });
  const leaves = new Mesh(cloud, drift);
  leaves.frustumCulled = false;
  const air = new ThreeScene();
  air.add(leaves);

  quad.material = water;
  await Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(air, camera)]);

  const sections = [...document.querySelectorAll<HTMLElement>("[data-mood]")].map((el) => ({ el, mood: el.dataset.mood as Mood }));
  let w = 1, h = 1, lastScroll = scrollY, gust = 0, px = room.x, py = room.y, hue = 0, drawn = "";

  return {
    resize(width, height, dpr) {
      w = width;
      h = height;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      fluid.resize(w / h);
      water.uniforms.uAspect.value = w / h;
      water.uniforms.uCols.value = Math.round(w / 21);
      water.uniforms.uRows.value = h / 23;
      drift.uniforms.uSize.value.set(w, h);
      drawn = "";
    },
    frame(time, dt, still) {
      // Whichever living section fills most of the window sets the mood. With none in view, rest.
      let best = 0, mood: Mood | null = null, top = 0, bottom = 0;
      for (const s of sections) {
        const r = s.el.getBoundingClientRect();
        const seen = Math.min(r.bottom, h) - Math.max(r.top, 0);
        if (seen > best) { best = seen; mood = s.mood; top = r.top; bottom = r.bottom; }
      }
      const scrolled = scrollY - lastScroll;
      lastScroll = scrollY;
      if (!mood) return;

      const u = water.uniforms, conditions = AIR[mood];
      const now = `${mood}${top}${room.light}`;
      if (still && now === drawn) return;
      drawn = now;

      u.uMood.value = MOODS.indexOf(mood);
      u.uEdge.value.set(1 - top / h, 1 - bottom / h);
      u.uTime.value = still ? 40 : time % 3600;
      u.uLight.value = drift.uniforms.uLight.value = room.light;
      u.uScroll.value = still ? 0 : -top / h;
      const dx = room.x - px, dy = room.y - py;
      px = room.x;
      py = room.y;
      const near = Math.hypot(dx, dy);
      u.uPresence.value = still || coarse ? 0 : damp(u.uPresence.value, 1, 2, dt);
      u.uBeam.value.set(damp(u.uBeam.value.x, room.x / w, 9, dt), damp(u.uBeam.value.y, 1 - room.y / h, 9, dt));

      if (!still) {
        // The ink changes colour slowly, so one gesture is one colour.
        hue += dt * 0.25;
        const mix = (o: number) => Math.max(0, Math.cos(hue * Math.PI * 2 - o));
        fluid.step(room.x / w, 1 - room.y / h, dt, [mix(0), mix(2.09), mix(4.19)]);

        gust = damp(gust, Math.max(-1, Math.min(1, scrolled / 40)), 3, dt);
        for (const [i, b] of bits.entries()) {
          const scale = 0.35 + b.depth;
          const flutter = Math.sin(time * b.rate * 1.3 + i * 2.1);
          const toX = (conditions.wind * (0.6 + 0.4 * Math.sin(time * 0.21 + i)) + flutter * 22) * scale;
          const toY = conditions.fall * scale * (1 + flutter * 0.25) - gust * 260 * scale;
          b.vx = damp(b.vx, toX, 1.6, dt);
          b.vy = damp(b.vy, toY, 1.6, dt);
          // The pointer pushes the air in front of it.
          const ax = b.x * w - room.x, ay = b.y * h - room.y, d2 = ax * ax + ay * ay;
          if (near > 1 && d2 < 26000) {
            const push = (1 - d2 / 26000) * 5 * scale;
            b.vx += Math.max(-40, Math.min(40, dx)) * push;
            b.vy += Math.max(-40, Math.min(40, dy)) * push;
          }
          b.x = (b.x + (b.vx * dt) / w + 1.1) % 1.1;
          b.y = (b.y + (b.vy * dt) / h + 1.1) % 1.1;
          b.spin += (0.25 * b.rate + b.vx * 0.004) * dt;
          b.tumble += (0.7 * b.rate + Math.abs(b.vy) * 0.006) * dt;
        }
      }
      for (const [i, b] of bits.entries()) {
        const shown = i / COUNT < conditions.amount ? 1 : 0;
        place.setXYZW(i, (b.x - 0.05) * w, (b.y - 0.05) * h, b.size * shown, b.depth);
        turn.setXYZ(i, b.spin, b.tumble, b.kind);
      }
      place.needsUpdate = turn.needsUpdate = true;
      drift.uniforms.uBubble.value = mood === "deep" ? 1 : 0;

      u.uInk.value = fluid.ink;
      u.uVel.value = fluid.velocity;
      quad.material = water;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      renderer.render(air, camera);
    },
    dispose() {
      fluid.dispose();
      [code, water, drift, cloud, flat, quad.geometry].forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
