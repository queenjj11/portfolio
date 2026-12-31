import {
  HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoBlending, OrthographicCamera, PerspectiveCamera, Plane, PlaneGeometry, RGBAFormat, Scene,
  ShaderMaterial, Vector4, WebGLRenderTarget, type IUniform, type WebGLRenderer,
} from "three";

const mips = { type: HalfFloatType, format: RGBAFormat, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true } as const;

/** Tone curve shared by everything that ends up on screen. */
export const filmGlsl = /* glsl */ `
vec3 film(vec3 c) {
  c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  c = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c;
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}`;

/**
 * The camera the scene is seen through. It gathers the picture in high range,
 * then adds what a real lens adds: glow round the brightest parts, corners that
 * fall off, a trace of colour fringe, grain, and water drops after a splash.
 */
export function createLens(renderer: WebGLRenderer, shared: Record<string, IUniform>, after = "") {
  const samples = window.matchMedia("(pointer: coarse)").matches ? 2 : 4;
  const picture = new WebGLRenderTarget(4, 4, { ...mips, samples });
  const mirror = new WebGLRenderTarget(4, 4, { ...mips, samples: 0 });
  const eye = new PerspectiveCamera(), flip = new Matrix4(), cut = new Plane(), corner = new Vector4(), side = new Vector4();
  eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false;
  shared.uMirror = { value: mirror.texture };
  shared.uClip = { value: -1e4 };
  shared.uWet = { value: 0 };
  shared.uGrain = { value: 0 };
  const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { ...shared, uPicture: { value: picture.texture } },
    depthTest: false, depthWrite: false, blending: NoBlending,
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uPicture;
      uniform vec2 uRes;
      uniform float uWet, uGrain, uTime, uExposure;
      ${filmGlsl}
      float rnd(vec2 p) { vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
      vec3 glow(vec2 uv, float lod) {
        vec2 e = exp2(lod) * 0.75 / uRes;
        return (textureLod(uPicture, uv + e, lod).rgb + textureLod(uPicture, uv - e, lod).rgb
              + textureLod(uPicture, uv + vec2(e.x, -e.y), lod).rgb + textureLod(uPicture, uv + vec2(-e.x, e.y), lod).rgb) * 0.25;
      }
      // Drops on the glass: each one is a small upside-down view of the scene.
      vec2 drops(vec2 uv, float n, float t) {
        vec2 p = uv * vec2(uRes.x / uRes.y, 1.0) * n;
        vec2 i = floor(p), r = vec2(rnd(i), rnd(i + 7.7));
        vec2 d = fract(p) - 0.25 - r * 0.5;
        d.y += (d.x * d.x) * 1.2;
        float size = (0.05 + 0.20 * r.x * r.y) * step(0.45, rnd(i + 3.1)) * smoothstep(0.0, 0.3, uWet * 1.6 - r.y);
        float k = smoothstep(size, size * 0.55, length(d));
        return d / max(size, 0.01) * k;
      }
      ${after}
      void main() {
        vec2 uv = vUv;
        float px = min(uRes.y, 1400.0);
        if (uWet > 0.002) uv -= (drops(uv, 5.0, uTime) * 0.045 + drops(uv + 0.37, 11.0, uTime) * 0.02);
        vec2 c = uv - 0.5;
        float edge = dot(c, c);
        vec2 fringe = c * edge * 0.0045;
        vec3 col = vec3(textureLod(uPicture, uv + fringe, 0.0).r, textureLod(uPicture, uv, 0.0).g, textureLod(uPicture, uv - fringe, 0.0).b);
        float base = log2(px / 700.0) + 0.6;
        vec3 halo = glow(uv, base + 1.6) * 0.34 + glow(uv, base + 3.0) * 0.30 + glow(uv, base + 4.4) * 0.22 + glow(uv, base + 5.6) * 0.14;
        col = mix(col, halo, 0.11) + max(halo - 1.1, 0.0) * 0.12;
        col *= uExposure * (1.0 - edge * 0.62);
        col = film(col);
        // Grain, stronger in the shadows.
        float g = rnd(gl_FragCoord.xy + fract(uGrain) * 311.0) + rnd(gl_FragCoord.xy + 31.0 + fract(uGrain) * 173.0) - 1.0;
        col += g * mix(0.030, 0.012, dot(col, vec3(0.33)));
        ${after ? "col = after(col, vUv);" : ""}
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  quad.frustumCulled = false;
  const flat = new Scene(), still = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  flat.add(quad);

  return {
    picture,
    /** Compiles the final step ahead of time. */
    ready: () => renderer.compileAsync(flat, still),
    resize(w: number, h: number) {
      picture.setSize(w, h);
      mirror.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    },
    /** Sees the scene from under the surface at `height`, for the water to reflect. */
    reflect(scene: Scene, camera: PerspectiveCamera, height: number) {
      flip.set(1, 0, 0, 0, 0, -1, 0, 2 * height, 0, 0, 1, 0, 0, 0, 0, 1);
      eye.matrixWorld.multiplyMatrices(flip, camera.matrixWorld);
      eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
      eye.projectionMatrix.copy(camera.projectionMatrix);
      eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      // The near plane is tilted to lie in the surface, so nothing under water is drawn and no pixel has to check.
      cut.normal.set(0, 1, 0);
      cut.constant = 0.015 - height;
      cut.applyMatrix4(eye.matrixWorldInverse);
      const m = eye.projectionMatrix.elements;
      side.set(cut.normal.x, cut.normal.y, cut.normal.z, cut.constant);
      corner.set((Math.sign(side.x) + m[8]) / m[0], (Math.sign(side.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
      side.multiplyScalar(2 / side.dot(corner));
      [m[2], m[6], m[10], m[14]] = [side.x, side.y, side.z + 1, side.w];
      shared.uClip.value = height - 0.015;
      renderer.setRenderTarget(mirror);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(scene, eye);
      shared.uClip.value = -1e4;
    },
    shoot(scene: Scene, camera: PerspectiveCamera) {
      renderer.setRenderTarget(picture);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(flat, still);
    },
    dispose() {
      [picture, mirror, quad.geometry, quad.material as ShaderMaterial].forEach((t) => t.dispose());
    },
  };
}
