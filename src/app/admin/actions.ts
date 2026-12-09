"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/auth";

export async function signOutOfAdmin() {
  try {
    // Deletes the session row and clears the cookie.
    await getAuth().api.signOut({ headers: await headers() });
  } catch {
    // Already signed out.
  }
  redirect("/admin/sign-in");
}
