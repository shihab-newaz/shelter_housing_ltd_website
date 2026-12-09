import type { Metadata } from "next";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { listAdmins } from "@/server/services/admins";
import { AddPersonForm, TeamTable } from "./team-client";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const session = await requireAdmin("owner");
  const entries = await listAdmins({ db: getDb() }, session);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold">Team</h1>
        <p className="mt-1 text-muted-foreground">
          People on this list sign in with their email and password. Admins manage content and inquiries; Owners can also
          manage this list, set passwords and delete inquiries.
        </p>
      </div>

      <AddPersonForm />

      <TeamTable
        currentEmail={session.email.toLowerCase()}
        entries={entries.map((entry) => ({ ...entry, addedAt: entry.addedAt.toISOString() }))}
      />
    </div>
  );
}
