import {
  HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene as ThreeScene, ShaderMaterial,
  TextureLoader, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import type { Scene } from "@/components/ui/Stage";
import { quadVert } from "@/components/hero/shaders";
import { drawCode } from "@/components/living/code";
import { createFluid } from "@/components/living/fluid";
import { person } from "@/content/site";
import { damp } from "@/lib/motion";
import { room } from "@/lib/room";
import { bodyFrag, portraitFrag } from "./shaders";

/** Room for the menu above the hair, in CSS pixels. */
const HEADROOM = 40;

export interface PortraitScene extends Scene {
  /** The torch, from 0 to 1 across the canvas, or null once it has left. */
  point(at: { x: number; y: number } | null): void;
  /** Opens the light over the whole portrait. */
  reveal(on: boolean): void;
}

export async function createPortrait(canvas: HTMLCanvasElement): Promise<PortraitScene> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true });
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.setClearColor(0, 0);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new Mesh(new PlaneGeometry(2, 2)), scene = new ThreeScene();
  quad.frustumCulled = false;
  scene.add(quad);
  const make = (fragmentShader: string, uniforms: ShaderMaterial["uniforms"]) =>
    new ShaderMaterial({ vertexShader: quadVert, fragmentShader, uniforms, blending: NoBlending, depthTest: false, depthWrite: false });
  const target = (w: number, h: number) =>
    new WebGLRenderTarget(w, h, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const pass = (m: ShaderMaterial, to: WebGLRenderTarget | null) => {
    quad.material = m;
    renderer.setRenderTarget(to);
    renderer.render(scene, camera);
  };

  const coarse = window.matchMedia("(pointer: coarse)").matches;
  // The skeleton is worked out afresh each frame, but only at the size its characters can show.
  const fine = coarse ? 340 : 560;
  const bones = target(fine, fine);
  const f = person.face, scale = f.height / 0.42;
  const body = make(bodyFrag, {
    uTurn: { value: new Vector2() }, uBeam: { value: new Vector2() }, uReach: { value: 0 },
    uFace: { value: new Vector3(f.x * 2 - 1, 1 - f.y * 2, scale) }, uTilt: { value: (f.tilt * Math.PI) / 180 }, uBreath: { value: 0 },
  });

  const photo = await new TextureLoader().loadAsync(person.photo);
  photo.premultiplyAlpha = true;
  photo.minFilter = LinearMipmapLinearFilter;
  photo.anisotropy = 4;

  const code = drawCode();
  const fluid = createFluid(renderer, quad, scene, camera);
  const portrait = make(portraitFrag, {
    uPhoto: { value: photo }, uBones: { value: bones.texture }, uCode: { value: code }, uInk: { value: null }, uVel: { value: null },
    uSize: { value: new Vector2(1, 1) }, uPlace: { value: new Vector3(0, 0, 1) }, uMelt: { value: new Vector2(-2, -1) }, uFaceAt: { value: new Vector2(f.x, 1 - f.y) },
    uBeam: { value: new Vector2(0.5, 0.6) }, uRadius: { value: 100 }, uOn: { value: 0 }, uWide: { value: 0 }, uTime: { value: 0 }, uDevelop: { value: 0 },
    uLight: { value: 0 }, uCols: { value: 90 }, uPx: { value: 1 },
  });
  quad.material = portrait;
  await renderer.compileAsync(scene, camera);

  let w = 1, h = 1, at: { x: number; y: number } | null = null, full = false, wide = 0, age = 0, seen = false, sweep = -1, hue = 0;
  const beam = new Vector2(0.5, 0.6), stir = new Vector2(0.5, 0.5);
  const u = portrait.uniforms;
  const place = u.uPlace.value as Vector3, face = new Vector2(0.5, 0.6);

  return {
    point(next) {
      // Arriving, the light starts where the pointer is and does not fly in from the last place it was.
      if (next && !at && u.uOn.value < 0.05) beam.set(next.x, next.y);
      at = next;
      if (next) seen = true;
    },
    reveal(on) { full = on; seen = true; },
    resize(width, height, dpr) {
      w = width;
      h = height;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      fluid.resize(w / h);
      u.uSize.value.set(w, h);
      u.uPx.value = 1 / dpr;
      // Beside the words it takes the right half of the screen, and reaches past the middle to dissolve there.
      const beside = innerWidth > innerHeight, half = beside ? innerWidth / 2 : w;
      const room_ = h - (beside ? HEADROOM : 0);
      // As tall as the screen, or wider if that leaves the half empty, but never cut above the collar.
      const side = Math.min(Math.max(room_ + 14, half * (beside ? 1.16 : 1.04)), room_ / 0.7);
      place.set(w - half * 0.5 - f.x * side, room_ - side, side);
      if (beside) u.uMelt.value.set(w - half * 1.2, w - half * 0.9);
      else u.uMelt.value.set(-2, -1);
      face.set((place.x + f.x * side) / w, (place.y + (1 - f.y) * side) / h);
      u.uCols.value = Math.round(Math.max(64, Math.min(132, side / 7)));
    },
    frame(time, dt, still) {
      age += dt;
      u.uTime.value = still ? 12 : time % 3600;
      u.uDevelop.value = still ? 1 : Math.min(1, u.uDevelop.value + dt / 1.9);

      // Until someone finds the light, it passes over by itself. A touch screen has no pointer, so there it comes back.
      let to = at;
      if (!at && !full && !still && (!seen || coarse)) {
        if (sweep < 0 && age > 3.2) sweep = 0;
        if (sweep >= 0) {
          sweep += dt / 4.2;
          if (sweep < 1) to = { x: face.x + Math.sin(sweep * Math.PI * 2) * 0.13 * place.z / w, y: face.y + (0.24 - sweep * 0.5) * place.z / h };
          // Once is enough with a mouse: people should get to look at the photograph.
          else { sweep = -1; age = coarse ? -9 : -Infinity; }
        }
      }
      const on = to || full ? 1 : 0;
      u.uOn.value = still ? on : damp(u.uOn.value, on, on ? 7 : 4, dt);
      const goal = to ?? face;
      if (to || full) beam.set(damp(beam.x, goal.x, still ? 60 : 11, dt), damp(beam.y, goal.y, still ? 60 : 11, dt));
      wide = still ? Number(full) : damp(wide, full ? 1 : 0, 3.4, dt);
      u.uWide.value = wide;
      u.uRadius.value = place.z * (coarse ? 0.25 : 0.23) + wide * Math.hypot(w, h) * 1.1;
      u.uBeam.value.copy(beam);

      if (!still) {
        hue += dt * 0.2;
        const mix = (o: number) => Math.max(0, Math.cos(hue * Math.PI * 2 - o)) * 0.8;
        if (to) stir.set(to.x, to.y);
        fluid.step(stir.x, stir.y, dt, at ? [mix(0), mix(2.09), mix(4.19)] : [0, 0, 0]);
      }

      if (u.uOn.value > 0.01) {
        const b = body.uniforms;
        const bx = ((beam.x * w - place.x) / place.z) * 2 - 1, by = ((beam.y * h - place.y) / place.z) * 2 - 1;
        b.uBeam.value.set(bx, by);
        b.uReach.value = (u.uRadius.value / place.z) * 2 * 1.35 + 0.1;
        // The skull looks towards the light, but only a little, because it has to match the face over it.
        const much = 0.16;
        b.uTurn.value.set(damp(b.uTurn.value.x, still ? 0 : -bx * much, 5, dt), damp(b.uTurn.value.y, still ? 0 : (by - 0.3) * much * 0.5, 5, dt));
        b.uBreath.value = still ? 0 : Math.sin(time * 1.3);
        pass(body, bones);
      }
      u.uInk.value = fluid.ink;
      u.uVel.value = fluid.velocity;
      u.uLight.value = room.light;
      pass(portrait, null);
    },
    dispose() {
      fluid.dispose();
      [code, bones, body, portrait, quad.geometry, photo].forEach((d) => d.dispose());
      renderer.dispose();
    },
  };
}
