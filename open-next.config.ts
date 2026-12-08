import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Incremental and tag caches (R2 / D1) are added with on-demand revalidation
// in later tickets; the port only needs the defaults.
export default defineCloudflareConfig({});
