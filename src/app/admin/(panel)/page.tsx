import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { INQUIRY_STATUS_LABELS } from "@/lib/inquiry-status";
import { cn } from "@/lib/utils";
import { projectAdminDeps, testimonialsDeps } from "@/server/app-deps";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { listAdmins } from "@/server/services/admins";
import { listAudit } from "@/server/services/audit";
import { countInquiriesByStatus, listInquiries } from "@/server/services/inquiry-inbox";
import { listAllProjects } from "@/server/services/project-admin";
import { listAllTestimonials } from "@/server/services/testimonials";
import { initialsOf } from "./_shell/account";
import { StatusBadge, formatReceived } from "./inquiries/inquiry-ui";
import { PageHeader } from "./page-header";
import { cardClass } from "./styles";

export const metadata: Metadata = { title: "Overview" };

const today = () =>
  new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", weekday: "long", day: "numeric", month: "long", year: "numeric" });

const ACTIVITY_VERBS = {
  create: "created",
  update: "edited",
  publish: "published",
  unpublish: "unpublished",
  reorder: "reordered",
  delete: "deleted",
} as const;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default async function AdminOverviewPage() {
  const session = await requireAdmin();
  const db = getDb();
  const isOwner = session.role === "owner";

  const [counts, recent, projects, testimonials, activity, team] = await Promise.all([
    countInquiriesByStatus({ db }, session),
    listInquiries({ db }, session, { limit: 5 }),
    listAllProjects({ db }, session),
    listAllTestimonials({ db }, session),
    listAudit({ db }, session, { limit: 5 }),
    isOwner ? listAdmins({ db }, session) : Promise.resolve(null),
  ]);

  const total = counts.new + counts.contacted + counts.closed;
  const publishedProjects = projects.filter((project) => project.published).length;
  const publishedTestimonials = testimonials.filter((testimonial) => testimonial.published).length;
  const owners = team?.filter((member) => member.role === "owner").length ?? 0;

  const stats: { label: string; figure: number; note: string; wide?: boolean; href: string }[] = [
    {
      label: "New inquiries",
      figure: counts.new,
      note: counts.new === 0 ? "You’re all caught up" : `${total} in total`,
      wide: true,
      href: "/admin/inquiries?status=new",
    },
    {
      label: "Published projects",
      figure: publishedProjects,
      note: `${plural(projects.length - publishedProjects, "draft")}`,
      href: "/admin/projects",
    },
    {
      label: "Testimonials",
      figure: publishedTestimonials,
      note: `${testimonials.length - publishedTestimonials} unpublished`,
      href: "/admin/testimonials",
    },
    ...(team
      ? [{ label: "Team members", figure: team.length, note: `${plural(owners, "Owner")}, ${plural(team.length - owners, "Admin")}`, href: "/admin/team" }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={today()}
        actions={
          <Button className="h-11" asChild>
            <Link href="/admin/projects/new">
              <Plus strokeWidth={1.5} /> New project
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className={cn(
              cardClass,
              "flex min-w-0 flex-col gap-1 p-5 transition-shadow hover:shadow-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              stat.wide ? "flex-[2_1_240px]" : "flex-[1_1_150px]",
            )}
          >
            <span className="font-medium text-muted-foreground">{stat.label}</span>
            <span className={cn("font-semibold leading-10", stat.wide ? "text-[32px]" : "text-2xl")}>{stat.figure}</span>
            <span className="text-xs text-muted-foreground">{stat.note}</span>
          </Link>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <section className={cn(cardClass, "min-w-0 flex-[2_1_520px] overflow-hidden")}>
          <div className="flex items-center justify-between py-2 pl-5 pr-2">
            <h2 className="font-display text-lg font-semibold">Recent inquiries</h2>
            <Button variant="secondary" className="h-11" asChild>
              <Link href="/admin/inquiries">View all</Link>
            </Button>
          </div>
          {recent.length === 0 ? (
            <p className="border-t px-5 py-8 text-center text-muted-foreground">No inquiries yet.</p>
          ) : (
            <ul>
              {recent.map((row) => (
                <li key={row.id} className="border-t">
                  <Link
                    href={`/admin/inquiries/${row.id}`}
                    className="flex items-center gap-3 px-5 py-3 hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-semibold">{row.name}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {row.email} · {formatReceived(row.receivedAt)}
                      </span>
                    </span>
                    <StatusBadge status={row.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={cn(cardClass, "min-w-0 flex-[1_1_300px] overflow-hidden")}>
          <div className="flex items-center justify-between py-2 pl-5 pr-2">
            <h2 className="font-display text-lg font-semibold">Recent activity</h2>
            <Button variant="secondary" className="h-11" asChild>
              <Link href="/admin/activity">View all</Link>
            </Button>
          </div>
          {activity.length === 0 ? (
            <p className="border-t px-5 py-8 text-center text-muted-foreground">No activity yet.</p>
          ) : (
            <ul>
              {activity.map((entry) => (
                <li key={entry.id} className="flex items-start gap-3 border-t px-5 py-3">
                  <span
                    aria-hidden
                    className="flex size-8 flex-none items-center justify-center rounded-full bg-accent text-xs font-semibold"
                  >
                    {initialsOf({ name: null, email: entry.actorEmail, role: "admin" })}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="line-clamp-2 break-words">
                      <strong className="font-semibold">{entry.actorEmail}</strong> {ACTIVITY_VERBS[entry.action]}{" "}
                      {entry.action === "reorder" ? "the projects" : <>{entry.entityType} {entry.entityLabel}</>}
                    </span>
                    <time dateTime={entry.at.toISOString()} className="text-xs text-muted-foreground">
                      {formatReceived(entry.at)}
                    </time>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
