import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  images: {
    // Image optimization on Workers needs a Cloudflare Images binding; until
    // project images move to R2 (ticket #3) we serve the bundled files as-is.
    unoptimized: true,
  },
};

export default nextConfig;

// Lets `next dev` read Cloudflare bindings (R2, env) via getCloudflareContext().
initOpenNextCloudflareForDev();
