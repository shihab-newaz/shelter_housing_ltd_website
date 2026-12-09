import type { Metadata } from "next";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminOverviewPage() {
  const session = await requireAdmin();
  const firstName = session.name?.split(" ")[0];

  return (
    <div className="space-y-2">
      <h1 className="font-display text-3xl font-semibold">{firstName ? `Welcome, ${firstName}` : "Welcome"}</h1>
      <p className="text-muted-foreground">
        {session.role === "owner"
          ? "You're an Owner: you can manage content, inquiries and who has access."
          : "You're an Admin: you can manage projects, testimonials and inquiries."}
      </p>
    </div>
  );
}
