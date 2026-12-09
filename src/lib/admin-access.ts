import { z } from "zod";
import { passwordSchema } from "./password-rules";

export const ROLE_LABELS = { owner: "Owner", admin: "Admin" } as const;

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email is required")
  .pipe(z.email("Please enter a valid email address"));

const nameField = z.string().trim().min(1, "Name is required").max(100, "That name is too long");

/** Shared by the add-person form and POST /api/admin/admins. */
export const addAdminSchema = z.object({
  name: nameField,
  email: emailField,
  role: z.enum(["owner", "admin"], { error: "Choose Owner or Admin" }),
  password: passwordSchema,
});

export interface AddAdminInput {
  name: string;
  email: string;
  role: "owner" | "admin";
  password: string;
}

export const changeRoleSchema = z.object({
  role: z.enum(["owner", "admin"], { error: "Choose Owner or Admin" }),
});

/** An Owner sets a new password for someone (e.g. they forgot theirs). */
export const setPasswordSchema = z.object({ password: passwordSchema });

/** The first Owner, created by `npm run admin:create-owner`. */
export const firstOwnerSchema = z.object({ name: nameField, email: emailField, password: passwordSchema });
