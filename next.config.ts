import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  // Imagens chegam reduzidas pelo navegador; vídeos grandes vão direto ao R2 (ver src/lib/midias.ts).
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;

initOpenNextCloudflareForDev();
