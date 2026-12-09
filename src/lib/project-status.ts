/** Kept out of the Drizzle schema so client components can import it without pulling in drizzle-orm. */
export const PROJECT_STATUSES = ["ongoing", "completed", "upcoming"] as const;
export type ProjectStatusValue = (typeof PROJECT_STATUSES)[number];
