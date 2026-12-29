import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  // صور الموقع والشعار: المتصفح يحفظها أسبوع بدل ما يطلبها كل مرة
  async headers() {
    const week = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }];
    return [{ source: "/img/:path*", headers: week }, { source: "/flags/:path*", headers: week }, { source: "/logo.png", headers: week }, { source: "/favicon.svg", headers: week }];
  },
};

export default nextConfig;
