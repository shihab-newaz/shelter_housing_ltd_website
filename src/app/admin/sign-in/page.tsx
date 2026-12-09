import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { logo } from "@/assets/Logo";
import { getAdminSession } from "@/server/auth/session";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage() {
  if (await getAdminSession()) redirect("/admin");

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border bg-background p-8 shadow-card">
        {/* The logo is white: it sits on the brand green, as in the site's navbar. */}
        <div className="-mx-8 -mt-8 rounded-t-lg bg-primary px-8 py-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} alt="Shelter Housing Ltd" className="mx-auto h-14 w-auto" />
        </div>
        <h1 className="mt-6 text-center font-display text-2xl font-semibold">Admin sign-in</h1>
        <SignInForm />
      </div>
    </main>
  );
}
