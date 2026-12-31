import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // While developing, a stylesheet keeps its address when it changes. Safari can then pair a new page
  // with an old stylesheet, which overlaps text and blocks buttons. Never storing it rules that out.
  headers: async () =>
    process.env.NODE_ENV === "development"
      ? [{ source: "/_next/static/chunks/:file*.css", headers: [{ key: "Cache-Control", value: "no-store" }] }]
      : [],
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
