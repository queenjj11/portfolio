import { ClampToEdgeWrapping, ImageBitmapLoader, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, Texture } from "three";

/**
 * Two skies, dusk and day, rendered once from volumetric clouds and stored as
 * pictures. Everything in the scenes is lit by them: the water mirrors them,
 * the haze takes their colour and the shadows are filled by them.
 */
export async function loadSkies() {
  const loader = new ImageBitmapLoader();
  loader.setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const [dusk, noon] = await Promise.all(["/sky/dusk.webp", "/sky/day.webp"].map(async (url) => {
    const t = new Texture(await loader.loadAsync(url) as unknown as HTMLImageElement);
    t.flipY = false;
    t.wrapS = RepeatWrapping;
    t.wrapT = ClampToEdgeWrapping;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    t.needsUpdate = true;
    return t;
  }));
  return {
    uniforms: { uDusk: { value: dusk }, uNoon: { value: noon } },
    dispose() { dusk.dispose(); noon.dispose(); },
  };
}

/** Sampling the skies, and the light they give. Colours are linear and can go above 1. */
export const skyGlsl = /* glsl */ `
uniform sampler2D uDusk, uNoon;
uniform float uLight;
const float PI = 3.14159265;
#define SUN normalize(mix(vec3(0.0, 0.0749, -0.9972), vec3(-0.5310, 0.4794, -0.8776), uLight))
#define SUNLIGHT mix(vec3(5.2, 1.95, 0.72), vec3(4.6, 4.2, 3.5), uLight)
vec3 unpackSky(vec3 e) { e = pow(e, vec3(2.2)); return e / (1.0 - min(e, 0.985)); }
vec2 skyUv(vec3 d) {
  float az = atan(d.x, -d.z) / PI;
  return vec2(atan(az * 3.6021) / 2.6 + 0.5, pow(asin(clamp(d.y, 0.0005, 1.0)) / (PI * 0.5), 0.7407));
}
vec3 skyAt(vec3 d, float lod) {
  vec2 uv = skyUv(normalize(d));
  vec3 n = uLight < 0.999 ? unpackSky(textureLod(uDusk, uv, lod).rgb) : vec3(0.0);
  vec3 y = uLight > 0.001 ? unpackSky(textureLod(uNoon, uv, lod).rgb) : vec3(0.0);
  return mix(n, y, uLight);
}
/** Soft light arriving on a surface that faces n. */
vec3 ambient(vec3 n) {
  vec3 up = skyAt(vec3(n.x * 0.5, 0.75, n.z * 0.5), 7.0), side = skyAt(vec3(n.x + 0.001, 0.12, n.z), 6.5);
  vec3 low = side * mix(vec3(0.26, 0.24, 0.30), vec3(0.30, 0.36, 0.34), uLight);
  return n.y > 0.0 ? mix(side, up, n.y) : mix(side, low, -n.y);
}
/** Distance fades into the sky behind it. */
vec3 airy(vec3 c, vec3 at, vec3 eye, float density) {
  vec3 d = at - eye;
  float far = length(d);
  vec3 h = skyAt(vec3(d.x, max(0.02, abs(d.y) * 0.2) * far * 0.02, d.z), 3.5);
  return mix(c, h, 1.0 - exp(-far * far * density * density));
}`;

export const skyFrag = /* glsl */ `
precision highp float;
varying vec3 vDir;
${skyGlsl}
void main() {
  vec3 d = normalize(vDir), s = SUN;
  vec3 col = skyAt(d, 0.0);
  // The disc itself, a little squashed and reddened where the air is thick.
  vec2 off = vec2(dot(d, normalize(cross(vec3(0, 1, 0), s))), d.y - s.y) / vec2(1.0, mix(0.93, 1.0, uLight));
  float r = length(off) * step(0.0, dot(d, s));
  float disc = 1.0 - smoothstep(0.0255, 0.0275, r);
  col += SUNLIGHT * disc * mix(2.6, 5.0, uLight) * mix(0.55 + 0.45 * smoothstep(0.0, 0.09, d.y), 1.0, uLight);
  gl_FragColor = vec4(col, 1.0);
}`;

/** Drawn on a full-screen quad at the far plane. */
export const skyVert = /* glsl */ `
varying vec3 vDir;
uniform mat4 uUnproject;
void main() {
  vec4 a = uUnproject * vec4(position.xy, 1.0, 1.0);
  vDir = a.xyz / a.w - cameraPosition;
  gl_Position = vec4(position.xy, 0.99999, 1.0);
}`;
