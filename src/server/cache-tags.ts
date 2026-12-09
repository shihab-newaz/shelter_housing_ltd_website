/**
 * Cache tags for public pages and data. Admin writes revalidate these so the
 * public site updates without a redeploy:
 *   - any project change → `projects` (lists, sitemap, home page)
 *   - a specific project  → `project:<slug>` (its page)
 */
export const projectTags = {
  all: "projects",
  one: (slug: string) => `project:${slug}`,
} as const;
