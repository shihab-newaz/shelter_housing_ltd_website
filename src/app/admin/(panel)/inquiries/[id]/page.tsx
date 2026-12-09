import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { NotFoundError } from "@/server/errors";
import { getInquiry } from "@/server/services/inquiry-inbox";
import { cardClass } from "../../styles";
import { StatusBadge, formatReceived } from "../inquiry-ui";
import { InquiryActions } from "./inquiry-actions";

export const metadata: Metadata = { title: "Inquiry" };

export default async function InquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  const { id } = await params;
  const inquiry = await getInquiry({ db: getDb() }, session, id).catch((error) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });

  return (
    <div className="space-y-6">
      <Link href="/admin/inquiries" className="text-sm text-muted-foreground hover:underline">
        ← Inquiries
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 font-display text-3xl font-semibold">
            {inquiry.name}
            <StatusBadge status={inquiry.status} />
          </h1>
          <p className="mt-1 text-muted-foreground">
            Received {formatReceived(inquiry.receivedAt)} (Dhaka)
            {!inquiry.notificationSent && " · the email notification for this inquiry wasn't sent"}
          </p>
        </div>
        <InquiryActions id={inquiry.id} status={inquiry.status} canDelete={session.role === "owner"} />
      </div>

      <dl className={cn(cardClass, "grid gap-4 p-5 sm:grid-cols-2")}>
        <div>
          <dt className="text-sm text-muted-foreground">Email</dt>
          <dd>
            <a href={`mailto:${inquiry.email}`} className="text-primary underline">
              {inquiry.email}
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Phone</dt>
          <dd>
            {inquiry.phone ? (
              <a href={`tel:${inquiry.phone.replace(/[^\d+]/g, "")}`} className="text-primary underline">
                {inquiry.phone}
              </a>
            ) : (
              "Not provided"
            )}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-sm text-muted-foreground">Message</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words">{inquiry.message}</dd>
        </div>
      </dl>
    </div>
  );
}
