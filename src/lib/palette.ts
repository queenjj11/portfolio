/**
 * The colours the shaders use. Keep them in step with the variables at the
 * top of globals.css: plum and wasabi with persimmon at night, pale olive and
 * salmon with plum when the lights are on.
 */
export const night = {
  room: "#30112d", deep: "#220a20", lit: "#64294f",
  persimmon: "#ff6b2c", salmon: "#ffa08a", wasabi: "#b9cc4c", teal: "#1d6f70", paper: "#edf1cc",
};
export const day = {
  room: "#e6e9c9", deep: "#d6dbae", lit: "#b7be8a",
  persimmon: "#d9541c", salmon: "#ffb09b", wasabi: "#a9bd3f", teal: "#2f8583", paper: "#30112d",
};

/** A hex colour as a GLSL vec3 literal. */
export const glsl = (hex: string) =>
  `vec3(${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).join(", ")})`;

/** Declares each colour as a constant, e.g. `n_wasabi` and `d_wasabi`. */
export const paletteGlsl = [["n", night], ["d", day]]
  .flatMap(([k, set]) => Object.entries(set).map(([name, hex]) => `const vec3 ${k}_${name} = ${glsl(hex)};`))
  .join("\n");
