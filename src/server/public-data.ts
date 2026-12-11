import { unstable_cache } from "next/cache";
import { getDb } from "@/server/db";
import { projectTags, testimonialTags } from "@/server/cache-tags";
import { getPublishedProjectBySlug, listPublishedProjects } from "@/server/services/projects";
import { listPublishedTestimonials } from "@/server/services/testimonials";

/**
 * Cached reads for the public site. Results live in the incremental cache
 * (R2 on Cloudflare) until an admin change revalidates their tags, so most
 * page views never touch the database.
 */
export const getPublishedProjects = unstable_cache(
  () => listPublishedProjects({ db: getDb() }),
  ["published-projects"],
  { tags: [projectTags.all] },
);

export const getPublishedTestimonials = unstable_cache(
  () => listPublishedTestimonials({ db: getDb() }),
  ["published-testimonials"],
  { tags: [testimonialTags.all] },
);

export function getPublishedProject(slug: string) {
  return unstable_cache(
    () => getPublishedProjectBySlug({ db: getDb() }, slug),
    ["published-project", slug],
    { tags: [projectTags.all, projectTags.one(slug)] },
  )();
}
