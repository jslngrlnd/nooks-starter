import type { NextConfig } from "next";

// Cache Components is deliberately off: it requires every uncached read to sit
// inside <Suspense>, which is friction we don't want in a 60-minute build.
const nextConfig: NextConfig = {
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
