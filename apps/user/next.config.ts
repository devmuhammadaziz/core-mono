import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@core/shared-types"],
};

export default nextConfig;
