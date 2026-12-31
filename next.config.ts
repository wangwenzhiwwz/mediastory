import type { NextConfig } from "next";

const staticCacheHeaders = [
  { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  compress: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ["@phosphor-icons/react"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      { source: "/brands/:path*", headers: staticCacheHeaders },
      { source: "/avatars/:path*", headers: staticCacheHeaders },
      { source: "/fonts/:path*", headers: staticCacheHeaders },
      { source: "/favicon.svg", headers: staticCacheHeaders },
      { source: "/favicon.ico", headers: staticCacheHeaders },
      { source: "/favicon-32x32.png", headers: staticCacheHeaders },
      { source: "/favicon-16x16.png", headers: staticCacheHeaders },
      { source: "/apple-icon.png", headers: staticCacheHeaders },
    ];
  },
};

export default nextConfig;
