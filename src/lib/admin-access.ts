import { z } from "zod";

export const ROLE_LABELS = { owner: "Owner", admin: "Admin" } as const;

/** Shared by the add-person form and POST /api/admin/admins. */
export const addAdminSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Email is required").pipe(z.email("Please enter a valid email address")),
  role: z.enum(["owner", "admin"], { error: "Choose Owner or Admin" }),
});

export const changeRoleSchema = z.object({
  role: z.enum(["owner", "admin"], { error: "Choose Owner or Admin" }),
});
