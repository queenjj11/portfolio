import {
  CanvasTexture, HalfFloatType, LinearFilter, Mesh, OrthographicCamera,
  PlaneGeometry, RGBAFormat, Scene as ThreeScene, ShaderMaterial, Vector2, Vector3, Vector4,
  WebGLRenderer, WebGLRenderTarget,
} from "three";
import type { Scene } from "@/components/ui/Stage";
import { hero } from "./state";
import { damp } from "@/lib/motion";
import { room } from "@/lib/room";
import { person } from "@/content/site";
import { quadVert, rippleFrag, trayFrag } from "./shaders";
import { drawSheet } from "./sheet";

const SIM = 300;
const STEP = 1 / 60;


export async function createHero(canvas: HTMLCanvasElement): Promise<Scene> {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-anybody").trim() || "sans-serif";
  await document.fonts.load(`900 100px ${family}`, "JIADHV").catch(() => {});

  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  // Reading shader logs blocks the page for up to half a second.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const scene = new ThreeScene();
  scene.add(quad);

  const target = () =>
    new WebGLRenderTarget(SIM, SIM, {
      type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false,
    });
  let front = target();
  let back = target();

  const sheetCanvas = document.createElement("canvas");
  let sheet = new CanvasTexture(sheetCanvas);

  const ripple = new ShaderMaterial({
    vertexShader: quadVert,
    fragmentShader: rippleFrag,
    uniforms: {
      uPrev: { value: null }, uTexel: { value: new Vector2() }, uAspect: { value: 1 },
      uStroke: { value: new Vector4(-1, -1, -1, -1) }, uForce: { value: 0 }, uDrop: { value: new Vector3() },
    },
  });
  const tray = new ShaderMaterial({
    vertexShader: quadVert,
    fragmentShader: trayFrag,
    uniforms: {
      uWater: { value: null }, uSheet: { value: sheet }, uTexel: { value: new Vector2() }, uAspect: { value: 1 },
      uTime: { value: 0 }, uLamp: { value: 0 }, uDevelop: { value: 0 }, uOver: { value: 0 }, uRoomLight: { value: 0 },
      uBeam: { value: new Vector2(0.5, 0.5) }, uBeamOn: { value: 0 }, uMenu: { value: 0.07 },
    },
  });

  const beam = new Vector2(0.5, 0.5);
  const last = new Vector2(0.5, 0.5);
  let clock = 0, nextDrop = 0.6, moved = false, strength = 0;
  let width = 1, height = 1;
  const onMove = () => { moved = true; };
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onMove, { passive: true });

  const step = (from: Vector2, to: Vector2, force: number, drop: [number, number, number]) => {
    const u = ripple.uniforms;
    u.uPrev.value = front.texture;
    u.uStroke.value.set(from.x, from.y, to.x, to.y);
    u.uForce.value = force;
    u.uDrop.value.set(...drop);
    quad.material = ripple;
    renderer.setRenderTarget(back);
    renderer.render(scene, camera);
    [front, back] = [back, front];
  };

  return {
    resize(w, h, dpr) {
      width = w;
      height = h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      const aspect = w / h;
      const simW = Math.round(SIM * Math.max(1, aspect));
      const simH = Math.round(SIM * Math.max(1, 1 / aspect));
      front.setSize(simW, simH);
      back.setSize(simW, simH);
      for (const m of [ripple, tray]) {
        m.uniforms.uTexel.value.set(1 / simW, 1 / simH);
        m.uniforms.uAspect.value = aspect;
      }
      tray.uniforms.uMenu.value = 64 / h;
      drawSheet(sheetCanvas, w, h, Math.min(dpr, 2048 / Math.max(w, h) + 0.4), [person.firstName.toUpperCase(), person.lastName.toUpperCase()], family);
      sheet.dispose();
      sheet = new CanvasTexture(sheetCanvas);
      sheet.minFilter = sheet.magFilter = LinearFilter;
      sheet.generateMipmaps = false;
      tray.uniforms.uSheet.value = sheet;
    },

    frame(time, dt, still) {
      const rect = canvas.getBoundingClientRect();
      const u = tray.uniforms;
      // With no pointer yet, the light wanders over the name by itself.
      const tx = moved ? (room.x - rect.left) / width : 0.5 + Math.sin(time * 0.35) * 0.32;
      const ty = moved ? 1 - (room.y - rect.top) / height : 0.6 + Math.cos(time * 0.47) * 0.16;
      beam.set(damp(beam.x, tx, 11, dt), damp(beam.y, ty, 11, dt));
      strength = damp(strength, room.develop > 0.75 ? 1 : 0, 3, dt);

      if (!still) {
        clock = Math.min(clock + dt, STEP * 3);
        const speed = Math.min(beam.distanceTo(last) * 6, 0.2);
        while (clock >= STEP) {
          clock -= STEP;
          let drop: [number, number, number] = [0, 0, 0];
          if (time > nextDrop) {
            nextDrop = time + 1.6 + Math.random() * 2.6;
            drop = [0.1 + Math.random() * 0.8, 0.15 + Math.random() * 0.75, 0.5];
          }
          step(last, beam, speed, drop);
          last.copy(beam);
        }
      }

      u.uWater.value = front.texture;
      u.uTime.value = still ? 0 : time % 1000;
      u.uLamp.value = hero.lamp;
      u.uDevelop.value = room.develop;
      u.uOver.value = hero.over;
      u.uRoomLight.value = room.light;
      u.uBeam.value.copy(beam);
      u.uBeamOn.value = strength;
      quad.material = tray;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },

    dispose() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      front.dispose();
      back.dispose();
      sheet.dispose();
      ripple.dispose();
      tray.dispose();
      quad.geometry.dispose();
      renderer.dispose();
    },
  };
}
