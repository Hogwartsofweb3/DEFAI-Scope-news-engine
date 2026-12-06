import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@defai/shared", "@defai/db", "@defai/graphics", "@defai/worker"],
  serverExternalPackages: ["@resvg/resvg-js", "satori"],
  webpack: (config, { isServer }) => {
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js"],
      ".mjs": [".mts", ".mjs"],
      ".cjs": [".cts", ".cjs"],
    };
    if (isServer) {
      config.externals = [...(config.externals || []), "@resvg/resvg-js", "satori"];
    }
    return config;
  },
};

export default nextConfig;
