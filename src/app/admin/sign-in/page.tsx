import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { logo } from "@/assets/Logo";
import { Button } from "@/components/ui/button";
import { NOT_ALLOWED } from "@/server/auth/better-auth";
import { getAdminSession } from "@/server/auth/session";
import { signInWithGoogle } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

/** `?error=` codes from Better Auth's Google callback and from `signInWithGoogle`. */
const ERRORS: Record<string, string> = {
  [NOT_ALLOWED]: "This Google account doesn't have access. Ask an Owner to add your email.",
  configuration: "Sign-in isn't set up correctly on the server. Tell the site's developer.",
  // Google sends this when you cancel on its consent screen.
  access_denied: "Sign-in was cancelled.",
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  if (await getAdminSession()) redirect("/admin");

  const { error } = await searchParams;
  const code = Array.isArray(error) ? error[0] : error;
  const message = code ? (ERRORS[code] ?? "Sign-in didn't work. Please try again.") : null;

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border bg-background p-8 shadow-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="Shelter Housing Ltd" className="mx-auto h-14 w-auto" />
        <h1 className="mt-6 text-center font-display text-2xl font-semibold">Admin sign-in</h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          Use the Google account your email was added with.
        </p>

        {message && (
          <p role="alert" className="mt-6 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {message}
          </p>
        )}

        <form action={signInWithGoogle} className="mt-6">
          <Button type="submit" className="w-full" size="lg">
            Sign in with Google
          </Button>
        </form>
      </div>
    </main>
  );
}
