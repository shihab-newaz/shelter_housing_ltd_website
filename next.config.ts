import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import { DEVICE_SIZES, IMAGE_QUALITY, IMAGE_SIZES } from "./src/lib/image-sizes";

const nextConfig: NextConfig = {
  images: {
    // Project photos are resized by the /media route (Cloudflare Images binding);
    // see src/lib/image-loader.ts.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    deviceSizes: DEVICE_SIZES,
    imageSizes: IMAGE_SIZES,
    qualities: [IMAGE_QUALITY],
  },
};

export default nextConfig;

// Lets `next dev` read Cloudflare bindings (R2, env) via getCloudflareContext().
initOpenNextCloudflareForDev();
