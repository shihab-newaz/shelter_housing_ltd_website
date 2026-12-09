import { z } from "zod";
import { PROJECT_STATUSES, type ProjectStatusValue } from "@/lib/project-status";
import { ElevatorType, ParkingAvailability } from "@/types/project";

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const ELEVATOR_SUGGESTIONS = Object.values(ElevatorType);
export const PARKING_SUGGESTIONS = Object.values(ParkingAvailability);
export const STATUS_LABELS: Record<ProjectStatusValue, string> = {
  ongoing: "Ongoing",
  completed: "Completed",
  upcoming: "Upcoming",
};

/** Optional free text: trimmed, and empty becomes null. */
const optionalText = (max = 200) =>
  z
    .string()
    .trim()
    .max(max, `${max} characters at most`)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));

/** The project form, shared by the admin UI and the API. */
export const projectInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120, "120 characters at most"),
  /** Empty means "generate from the title" (new projects) or "keep the current one" (edits). */
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(80, "80 characters at most")
    .refine((value) => value === "" || SLUG_PATTERN.test(value), "Use lowercase letters, numbers and single hyphens")
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  location: z.string().trim().min(1, "Location is required").max(200, "200 characters at most"),
  status: z.enum(PROJECT_STATUSES, { error: "Choose a status" }),
  featured: z.boolean().optional().default(false),
  landArea: optionalText(),
  buildingHeight: optionalText(),
  floors: optionalText(),
  units: z
    .number({ error: "Enter a whole number" })
    .int("Enter a whole number")
    .min(0, "Can't be negative")
    .max(100000, "That's too many")
    .optional()
    .nullable()
    .transform((value) => value ?? null),
  completionDate: optionalText(),
  elevator: optionalText(),
  parking: optionalText(),
  fullAddress: optionalText(500),
  flatSizes: z
    .array(z.string().trim().min(1, "Flat sizes can't be empty").max(60, "60 characters at most"))
    .max(30, "30 flat sizes at most")
    .optional()
    .default([]),
});

/** Written out: zod's inferred types lose required-ness without strictNullChecks. */
export interface ProjectInput {
  title: string;
  slug: string | null;
  location: string;
  status: ProjectStatusValue;
  featured: boolean;
  landArea: string | null;
  buildingHeight: string | null;
  floors: string | null;
  units: number | null;
  completionDate: string | null;
  elevator: string | null;
  parking: string | null;
  fullAddress: string | null;
  flatSizes: string[];
}

export const reorderSchema = z.object({
  ids: z.array(z.uuid()).min(1),
});

export const featuredSchema = z.object({ featured: z.boolean() });

/** First message per top-level field ("flatSizes" covers every row). */
export function fieldErrorsFrom(issues: readonly { path: readonly PropertyKey[]; message: string }[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= issue.message;
  }
  return errors;
}
