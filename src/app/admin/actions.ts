"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/auth";

export async function signInWithGoogle() {
  let url: string | undefined;
  try {
    // Sets the OAuth state cookie (via the nextCookies plugin) and returns Google's consent URL.
    const result = await getAuth().api.signInSocial({
      body: { provider: "google", callbackURL: "/admin", errorCallbackURL: "/admin/sign-in" },
      headers: await headers(),
    });
    url = result.url;
  } catch (error) {
    console.error("Google sign-in could not start", error);
  }
  redirect(url ?? "/admin/sign-in?error=configuration");
}

export async function signOutOfAdmin() {
  try {
    // Deletes the session row and clears the cookie.
    await getAuth().api.signOut({ headers: await headers() });
  } catch {
    // Already signed out.
  }
  redirect("/admin/sign-in");
}
