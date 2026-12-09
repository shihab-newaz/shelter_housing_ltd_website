import { z } from "zod";

/** The testimonial form, shared by the admin UI and the API. */
export const testimonialInputSchema = z.object({
  quote: z.string().trim().min(1, "Quote is required").max(1000, "1,000 characters at most"),
  author: z.string().trim().min(1, "Name is required").max(100, "100 characters at most"),
  role: z
    .string()
    .trim()
    .max(120, "120 characters at most")
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
});

/** Written out: zod's inferred types lose required-ness without strictNullChecks. */
export interface TestimonialInput {
  quote: string;
  author: string;
  role: string | null;
}
