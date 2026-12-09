import "server-only";
import { revalidateTag } from "next/cache";
import { getDb } from "@/server/db";
import type { ProjectAdminDeps } from "@/server/services/project-admin";

/** Expire public cache tags now, so the next visitor gets fresh pages. */
function revalidate(tags: string[]) {
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
}

/** Real dependencies for services called from route handlers and pages. */
export function projectAdminDeps(): ProjectAdminDeps {
  return { db: getDb(), revalidate };
}
