import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { countInquiriesByStatus } from "@/server/services/inquiry-inbox";
import { cardClass } from "./styles";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminOverviewPage() {
  const session = await requireAdmin();
  const counts = await countInquiriesByStatus({ db: getDb() }, session);
  const firstName = session.name?.split(" ")[0];

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold">{firstName ? `Welcome, ${firstName}` : "Welcome"}</h1>
        <p className="text-muted-foreground">
          {session.role === "owner"
            ? "You're an Owner: you can manage content, inquiries and who has access."
            : "You're an Admin: you can manage projects, testimonials and inquiries."}
        </p>
      </div>

      <Link
        href="/admin/inquiries?status=new"
        className={cn(cardClass, "block max-w-sm p-5 transition-shadow hover:shadow-hover")}
      >
        <div className="text-sm text-muted-foreground">New inquiries</div>
        <div className="mt-1 font-display text-4xl font-semibold">{counts.new}</div>
        <div className="mt-1 text-sm text-muted-foreground">
          {counts.new === 0 ? "You're all caught up." : "Waiting for someone to get in touch."}
        </div>
      </Link>
    </div>
  );
}
