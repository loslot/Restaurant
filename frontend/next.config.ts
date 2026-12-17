import type { NextConfig } from "next";

const API = process.env.API_INTERNAL_URL ?? "http://localhost:8000";
const apiUrl = new URL(API);

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    // Uploaded images are already WebP at 480/960/1600 — the loader just picks the right one.
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: apiUrl.protocol.replace(":", "") as "http" | "https",
        hostname: apiUrl.hostname,
        port: apiUrl.port,
        pathname: "/uploads/**",
      },
    ],
  },
  async rewrites() {
    // Same-origin proxy to FastAPI, so the refresh cookie and uploads work without CORS.
    // `afterFiles` lets our own /api/revalidate route win.
    return {
      beforeFiles: [],
      afterFiles: [
        { source: "/api/:path*", destination: `${API}/api/:path*` },
        { source: "/uploads/:path*", destination: `${API}/uploads/:path*` },
      ],
      fallback: [],
    };
  },
};

export default nextConfig;
