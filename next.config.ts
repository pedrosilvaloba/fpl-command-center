import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Reuse only visited routes in this browser. No shared HTML cache.
  experimental: { staleTimes: { dynamic: 30 } },
};

export default nextConfig;
