import { z } from "zod";

/**
 * The contact form's fields, shared by the form (instant feedback) and
 * POST /api/inquiries (the real check).
 */
export const inquiryInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name is too long"),
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .max(254, "Email is too long")
    .pipe(z.email("Please enter a valid email address")),
  phone: z
    .string()
    .trim()
    .refine((value) => value === "" || /^[\d\s\-+()]{7,20}$/.test(value), "Please enter a valid phone number")
    .transform((value) => (value === "" ? null : value))
    .optional()
    .transform((value) => value ?? null),
  message: z
    .string()
    .trim()
    .min(1, "Message is required")
    .min(10, "Message must be at least 10 characters")
    .max(5000, "Message is too long (5,000 characters at most)"),
});

/** Written out because zod's inferred types lose required-ness without strictNullChecks. */
export interface InquiryInput {
  name: string;
  email: string;
  phone: string | null;
  message: string;
}
export type InquiryField = keyof InquiryInput;
export type InquiryFieldErrors = Partial<Record<InquiryField, string>>;

/** The honeypot field: hidden from people, filled in by naive bots. */
export const HONEYPOT_FIELD = "website";

/** Validates the form fields, returning the first message for each invalid field. */
export function validateInquiry(
  input: unknown,
): { success: true; data: InquiryInput } | { success: false; fieldErrors: InquiryFieldErrors } {
  const result = inquiryInputSchema.safeParse(input);
  if (result.success) return { success: true, data: result.data as InquiryInput };

  const fieldErrors: InquiryFieldErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as InquiryField | undefined;
    if (field && !fieldErrors[field]) {
      // A missing or non-string field gets the same message as an empty one.
      fieldErrors[field] = issue.code === "invalid_type" ? requiredMessage(field) : issue.message;
    }
  }
  return { success: false, fieldErrors };
}

function requiredMessage(field: InquiryField): string {
  return field === "phone" ? "Please enter a valid phone number" : `${field[0].toUpperCase()}${field.slice(1)} is required`;
}
