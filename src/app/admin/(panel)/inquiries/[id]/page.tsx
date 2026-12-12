import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { NotFoundError } from "@/server/errors";
import { getInquiry } from "@/server/services/inquiry-inbox";
import { Crumb } from "../../_shell/crumb";
import { PageHeader } from "../../page-header";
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
      <Crumb label={inquiry.name} />
      <PageHeader
        title={inquiry.name}
        badge={<StatusBadge status={inquiry.status} />}
        description={
          <>
            Received {formatReceived(inquiry.receivedAt)}
            {!inquiry.notificationSent && " · the email notification for this inquiry wasn’t sent"}
          </>
        }
        actions={
          <Button variant="secondary" className="h-11" asChild>
            <Link href="/admin/inquiries">Back to inquiries</Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[2_1_480px] flex-col gap-6">
          <section className={cn(cardClass, "p-6")}>
            <h2 className="mb-3 font-display text-lg font-semibold">Message</h2>
            <p className="whitespace-pre-wrap break-words leading-relaxed">{inquiry.message}</p>
          </section>

          <section className={cn(cardClass, "p-6")}>
            <h2 className="mb-3 font-display text-lg font-semibold">Contact details</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Email</dt>
                <dd className="break-all">{inquiry.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Phone</dt>
                <dd>{inquiry.phone ?? "Not provided"}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button className="h-11" asChild>
                <a href={`mailto:${inquiry.email}`}>
                  <Mail strokeWidth={1.5} /> Email
                </a>
              </Button>
              {inquiry.phone && (
                <Button variant="secondary" className="h-11" asChild>
                  <a href={`tel:${inquiry.phone.replace(/[^\d+]/g, "")}`}>
                    <Phone strokeWidth={1.5} /> Call
                  </a>
                </Button>
              )}
            </div>
          </section>
        </div>

        <InquiryActions
          id={inquiry.id}
          status={inquiry.status}
          receivedAt={inquiry.receivedAt.toISOString()}
          canDelete={session.role === "owner"}
        />
      </div>
    </div>
  );
}
