import type { Metadata } from "next";
import { requireAdmin } from "@/server/auth/session";
import { cardClass } from "../styles";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const session = await requireAdmin();

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Account</h1>
        <p className="mt-1 text-muted-foreground">
          Signed in as {session.name ? `${session.name} (${session.email})` : session.email}.
        </p>
      </div>
      <section className={`${cardClass} p-6`}>
        <h2 className="font-display text-xl font-semibold">Change password</h2>
        <ChangePasswordForm />
      </section>
    </div>
  );
}
