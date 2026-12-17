import type { NextConfig } from "next";

// Static export so GitHub Pages can serve the `out/` folder directly.
const nextConfig: NextConfig = {
  output: "export",
  // Served from https://sheshant.github.io/games/ (a GitHub project site).
  basePath: "/games",
  images: { unoptimized: true },
  // Hide the dev-only "N" badge: it covered the game controls on phones.
  devIndicators: false,
};

export default nextConfig;
