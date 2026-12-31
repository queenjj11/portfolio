import {
  BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, ShaderMaterial, type IUniform,
} from "three";
import { skyGlsl } from "@/components/real/sky";
import { about } from "@/content/site";

type P = [number, number, number];

/** A folded paper boat, about two units long, floating at y = 0. */
export function boatGeometry() {
  const A: P = [-1.15, 0.52, 0], B: P = [1.15, 0.52, 0], K: P = [-0.55, -0.16, 0], L: P = [0.55, -0.16, 0];
  const tris: P[][] = [];
  for (const s of [1, -1]) {
    const M: P = [0, 0.3, 0.42 * s], N: P = [0, -0.16, 0.13 * s];
    tris.push([A, K, M], [K, N, M], [N, L, M], [L, B, M]);
    // The sail is the folded middle of the sheet, standing up between the sides.
    const top: P = [0, 1.18, 0];
    tris.push([[-0.62, 0.16, 0.16 * s], [0, 0.1, 0.24 * s], top], [[0, 0.1, 0.24 * s], [0.62, 0.16, 0.16 * s], top]);
  }
  tris.push([K, [0, -0.16, 0.13], [0, -0.16, -0.13]], [L, [0, -0.16, 0.13], [0, -0.16, -0.13]]);
  // Each facet is cut into smaller ones so the paper can bow and buckle a little between its folds.
  const at: number[] = [], edge: number[] = [], sail: number[] = [], CUT = 7;
  tris.forEach(([a, b, c], n) => {
    const isSail = Math.abs(c[1] - 1.18) < 0.001 ? 1 : 0;
    const bow = (isSail ? 0.055 : 0.045) * (n % 2 ? 0.8 : 1);
    const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]);
    let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...m) || 1;
    const out = m[2] * (a[2] + b[2] + c[2]) < 0 ? -1 : 1;
    m = m.map((k) => (k / len) * out);
    const put = (i: number, j: number) => {
      const s = i / CUT, t = j / CUT, r = 1 - s - t, lift = bow * 27 * r * s * t * (n > 11 ? 0 : 1);
      for (let k = 0; k < 3; k++) at.push(a[k] * r + b[k] * s + c[k] * t + m[k] * lift);
      edge.push(r, s, t);
      sail.push(isSail);
    };
    for (let i = 0; i < CUT; i++) for (let j = 0; j < CUT - i; j++) {
      put(i, j); put(i + 1, j); put(i, j + 1);
      if (i + j < CUT - 1) { put(i + 1, j); put(i + 1, j + 1); put(i, j + 1); }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("aEdge", new BufferAttribute(new Float32Array(edge), 3));
  g.setAttribute("aSail", new BufferAttribute(new Float32Array(sail), 1));
  return g;
}

/** A printed page. The words are the biography from this site, far too small to read at sea. */
export function pageTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, 1024, 1024);
  x.fillStyle = "#1a1016";
  const words = String(about.bio).split(" ");
  let i = 0;
  for (let y = 40; y < 1010; y += 27) {
    const head = (y - 40) % 324 === 0;
    x.font = head ? "bold 30px Georgia, serif" : "19px Georgia, serif";
    let line = "";
    while (x.measureText(`${line} ${words[i % words.length]}`).width < (head ? 420 : 940)) line += ` ${words[i++ % words.length]}`;
    x.fillText(line, 38, y);
  }
  const t = new CanvasTexture(c);
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 8;
  return t;
}

/** Paper: matt, slightly buckled, bright along its folds, letting the low sun through and dark where it is wet. */
export function boatMaterial(shared: Record<string, IUniform>, page: CanvasTexture) {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { ...shared, uPage: { value: page }, uSoak: { value: 0 }, uSeen: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 aEdge; attribute float aSail;
      varying vec3 vAt; varying vec3 vWorld; varying vec3 vEdge; varying float vSail;
      void main() {
        vAt = position; vEdge = aEdge; vSail = aSail;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vAt; varying vec3 vWorld; varying vec3 vEdge; varying float vSail;
      uniform sampler2D uPage, uFoam;
      uniform float uClip, uSoak, uSeen;
      ${skyGlsl}
      void main() {
        if (vWorld.y < uClip) discard;
        vec3 view = normalize(cameraPosition - vWorld);
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (dot(n, view) < 0.0) n = -n;
        // Buckles and fibres.
        vec2 q = vAt.xy + vAt.z * 0.7;
        float bump = texture2D(uFoam, q * 0.32).b * 1.6 + texture2D(uFoam, q * 0.7 + 0.3).a * 0.30;
        n = normalize(n - (dFdx(bump) * normalize(dFdx(vWorld)) + dFdy(bump) * normalize(dFdy(vWorld))) * 1.6);
        vec3 sun = SUN;
        float d = dot(n, sun);
        float inside = mix(1.0, smoothstep(0.05, 0.62, vAt.y), vSail) * smoothstep(-0.35, 0.12, vAt.y);
        vec3 paper = vec3(0.90, 0.885, 0.84) * (0.95 + 0.06 * texture2D(uFoam, q * 2.3).a);
        vec3 ink = texture2D(uPage, vec2(vAt.x * 0.46 + 0.5 + vAt.z * 0.2, vAt.y * 0.62 + 0.18)).rgb;
        paper *= mix(vec3(1.0), ink, 0.78);
        // A drawn line round the sail and the wet lower edge.
        paper = mix(paper, vec3(0.86, 0.20, 0.05), vSail * smoothstep(0.90, 0.905, vAt.y + texture2D(uFoam, q * 1.1).b * 0.012));
        float wet = smoothstep(0.10 + uSoak * 0.38, -0.02 + uSoak * 0.30, vAt.y + (texture2D(uFoam, q * 0.8).b - 0.5) * 0.16) * (1.0 - vSail * 0.6);
        paper *= mix(1.0, 0.56, wet);
        vec3 light = SUNLIGHT * 0.62 * max(d, 0.0) * mix(0.6, 1.0, inside) + ambient(n) * inside * 1.45;
        // One sheet lets the sun through, two let less.
        light += SUNLIGHT * vec3(1.0, 0.80, 0.55) * max(-d, 0.0) * mix(0.27, 0.40, vSail) * mix(1.0, 1.35, wet);
        light = mix(light, vec3(dot(light, vec3(0.32, 0.50, 0.18))) * vec3(1.10, 1.0, 0.92), 0.38);
        vec3 col = paper * light;
        // The folds: worn white, with a thin shadow beside them.
        float e = min(vEdge.x, min(vEdge.y, vEdge.z)), w = fwidth(e);
        col *= 1.0 - 0.20 * (1.0 - smoothstep(0.0, 0.05, e));
        col += light * 0.30 * (1.0 - smoothstep(0.004, 0.004 + w * 1.5, e));
        col += skyAt(reflect(-view, n), 5.0) * (0.03 + 0.10 * wet) * pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
        gl_FragColor = vec4(col, uSeen);
      }`,
  });
}
