import type { NextConfig } from "next";

// Static export: the whole site is prerendered to ./out and can be served by any
// static host. Set NEXT_PUBLIC_BASE_PATH (e.g. "/Complexity-science-hub") when
// hosting under a sub-path such as GitHub Pages project sites.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: basePath || undefined,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
