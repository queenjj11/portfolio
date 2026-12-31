/** The open sea: direction, height and speed of each wave. One list, used by the water and by whatever floats on it. */
const WAVES = [
  [0.10, 0.34, 0.130, 0.95], [-0.24, 0.52, 0.085, 1.30], [0.42, 0.61, 0.055, 1.62], [-0.61, 0.98, 0.036, 2.05],
  [0.95, 1.22, 0.024, 2.60], [-0.30, 1.85, 0.018, 2.95], [1.70, 1.60, 0.011, 3.40], [-1.55, 2.60, 0.008, 3.90],
];

/** Crests are a little sharper than troughs, as they are at sea. */
export const swellAt = (x: number, z: number, t: number) =>
  WAVES.reduce((y, [a, b, h, s], i) => y + h * (Math.exp(Math.sin(x * a + z * b + t * s + i * 1.7)) - 1.266), 0);

export const swellGlsl = /* glsl */ `
float swell(vec2 p, float t) {
  float y = 0.0;
  ${WAVES.map(([a, b, h, s], i) => `y += ${h.toFixed(4)} * (exp(sin(dot(p, vec2(${a.toFixed(3)}, ${b.toFixed(3)})) + t * ${s.toFixed(3)} + ${(i * 1.7).toFixed(3)})) - 1.266);`).join("\n  ")}
  return y;
}`;
