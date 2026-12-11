import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { getPublishedProjects } from "@/server/public-data";

/** Home page plus every published project; refreshed with the `projects` tag. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const projects = await getPublishedProjects();

  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    ...projects.map((project) => ({
      url: `${SITE_URL}/projects/${project.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
