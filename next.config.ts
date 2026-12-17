import type { NextConfig } from "next";

// Static export so GitHub Pages can serve the `out/` folder directly.
const nextConfig: NextConfig = {
  output: "export",
  // The website is served from https://sheshant.github.io/games/ (a GitHub project site);
  // the iOS and Android apps load the files from their own root.
  basePath: process.env.NEXT_PUBLIC_BUILD_TARGET === "app" ? undefined : "/games",
  images: { unoptimized: true },
  // Hide the dev-only "N" badge: it covered the game controls on phones.
  devIndicators: false,
};

export default nextConfig;
