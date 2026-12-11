import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";

/**
 * Rendered pages and `unstable_cache` data live in R2 (NEXT_INC_CACHE_R2_BUCKET);
 * revalidated tags are recorded in D1 (NEXT_TAG_CACHE_D1). Pages use
 * on-demand tag revalidation only, so no revalidation queue is needed.
 */
export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  tagCache: d1NextTagCache,
});
