import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/auth/session";
import { analyticsConfigFromEnv, countryName, fetchWebAnalytics, fillDays, type Ranked, type WebAnalytics } from "@/server/services/web-analytics";
import { cn } from "@/lib/utils";
import { PageHeader } from "../page-header";
import { cardClass } from "../styles";

export const metadata: Metadata = { title: "Analytics" };

const RANGES = [7, 30, 90] as const;
const nf = new Intl.NumberFormat("en-GB");

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin();
  const { days: raw } = await searchParams;
  const days = RANGES.find((d) => String(d) === raw) ?? 30;

  const config = analyticsConfigFromEnv();
  let data: WebAnalytics | null = null;
  let error: string | null = null;
  if (config) {
    try {
      data = await fetchWebAnalytics(config, days);
    } catch (e) {
      error = e instanceof Error ? e.message : "Could not load analytics.";
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" description="Visitors to the public site, from Cloudflare Web Analytics." />

      {!config ? (
        <Notice>
          Analytics isn’t connected yet. Set <code>CF_ACCOUNT_ID</code>, <code>CF_WEB_ANALYTICS_SITE_TAG</code> and{" "}
          <code>CF_ANALYTICS_API_TOKEN</code> (see <code>.env.example</code>).
        </Notice>
      ) : error ? (
        <Notice>Couldn’t load analytics: {error}</Notice>
      ) : data ? (
        <>
          <div className="flex gap-2">
            {RANGES.map((d) => (
              <Link
                key={d}
                href={`/admin/analytics?days=${d}`}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-sm",
                  d === days ? "bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
                )}
              >
                Last {d} days
              </Link>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Stat label="Page views" figure={data.views} />
            <Stat label="Visits" figure={data.visits} />
          </div>

          <Daily daily={fillDays(data.daily, days)} />

          <div className="grid gap-4 lg:grid-cols-3">
            <RankedList title="Top pages" rows={data.pages} />
            <RankedList title="Countries" rows={data.countries.map((c) => ({ ...c, label: countryName(c.label) }))} />
            <RankedList title="Referrers" rows={data.referrers} />
          </div>
        </>
      ) : null}
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div className={cn(cardClass, "p-5 text-sm text-muted-foreground")}>{children}</div>;
}

function Stat({ label, figure }: { label: string; figure: number }) {
  return (
    <div className={cn(cardClass, "p-5")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{nf.format(figure)}</p>
    </div>
  );
}

function Daily({ daily }: { daily: WebAnalytics["daily"] }) {
  if (daily.every((d) => d.views === 0)) return null;
  const max = Math.max(...daily.map((d) => d.views), 1);
  return (
    <div className={cn(cardClass, "p-5")}>
      <p className="mb-3 text-sm text-muted-foreground">Page views per day</p>
      <div className="flex h-32 items-end gap-px" role="img" aria-label="Daily page views">
        {daily.map((d) => (
          <div
            key={d.date}
            title={`${d.date}: ${nf.format(d.views)} views`}
            className="flex-1 rounded-t-sm bg-primary"
            style={{ height: `${d.views === 0 ? 1 : Math.max((d.views / max) * 100, 3)}%` }}
          />
        ))}
      </div>
    </div>
  );
}

function RankedList({ title, rows }: { title: string; rows: Ranked[] }) {
  return (
    <div className={cn(cardClass, "p-5")}>
      <p className="mb-3 text-sm font-medium">{title}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No data yet</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {rows.map((r) => (
            <li key={r.label} className="flex justify-between gap-3">
              <span className="truncate">{r.label}</span>
              <span className="tabular-nums text-muted-foreground">{nf.format(r.views)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
