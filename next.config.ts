import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() { return { beforeFiles: [{ source: "/", destination: "/landing.html" }], afterFiles: [], fallback: [] }; },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
