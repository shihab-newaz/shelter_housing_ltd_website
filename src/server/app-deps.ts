import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { revalidateTag } from "next/cache";
import { getDb } from "@/server/db";
import type { ProjectAdminDeps } from "@/server/services/project-admin";
import type { TestimonialsDeps } from "@/server/services/testimonials";
import { r2Storage, type MediaStorage } from "@/server/storage";

/** Expire public cache tags now, so the next visitor gets fresh pages. */
function revalidate(tags: string[]) {
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
}

function log(message: string, error: unknown) {
  console.error(message, error);
}

/** The MEDIA bucket, looked up only when a file is actually stored or deleted. */
const mediaStorage: MediaStorage = {
  put: (key, body, contentType) => r2Storage(getCloudflareContext().env.MEDIA).put(key, body, contentType),
  delete: (keys) => r2Storage(getCloudflareContext().env.MEDIA).delete(keys),
};

/** Real dependencies for services called from route handlers and pages. */
export function projectAdminDeps(): ProjectAdminDeps {
  return { db: getDb(), revalidate, storage: mediaStorage, log };
}

export function testimonialsDeps(): TestimonialsDeps {
  return { db: getDb(), revalidate };
}
