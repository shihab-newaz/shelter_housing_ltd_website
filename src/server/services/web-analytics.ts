/**
 * Reads Cloudflare Web Analytics (RUM) numbers through the GraphQL Analytics API.
 * Needs CF_ACCOUNT_ID, CF_WEB_ANALYTICS_SITE_TAG and CF_ANALYTICS_API_TOKEN
 * (a token with "Account Analytics: Read"). Returns `null` while any is missing.
 */

export interface AnalyticsConfig {
  accountId: string;
  siteTag: string;
  apiToken: string;
}

export interface Ranked {
  label: string;
  views: number;
  visits: number;
}

export interface WebAnalytics {
  views: number;
  visits: number;
  daily: { date: string; views: number; visits: number }[];
  pages: Ranked[];
  countries: Ranked[];
  referrers: Ranked[];
}

export function analyticsConfigFromEnv(env: Record<string, string | undefined> = process.env): AnalyticsConfig | null {
  const accountId = env.CF_ACCOUNT_ID;
  const siteTag = env.CF_WEB_ANALYTICS_SITE_TAG;
  const apiToken = env.CF_ANALYTICS_API_TOKEN;
  return accountId && siteTag && apiToken ? { accountId, siteTag, apiToken } : null;
}

const QUERY = `
query ($accountTag: string!, $filter: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      totals: rumPageloadEventsAdaptiveGroups(filter: $filter, limit: 1) { count sum { visits } }
      daily: rumPageloadEventsAdaptiveGroups(filter: $filter, limit: 400, orderBy: [date_ASC]) { count sum { visits } dimensions { date } }
      pages: rumPageloadEventsAdaptiveGroups(filter: $filter, limit: 10, orderBy: [count_DESC]) { count sum { visits } dimensions { requestPath } }
      countries: rumPageloadEventsAdaptiveGroups(filter: $filter, limit: 10, orderBy: [count_DESC]) { count sum { visits } dimensions { countryName } }
      referrers: rumPageloadEventsAdaptiveGroups(filter: $filter, limit: 10, orderBy: [count_DESC]) { count sum { visits } dimensions { refererHost } }
    }
  }
}`;

interface Group<D> {
  count: number;
  sum: { visits: number };
  dimensions?: D;
}

interface Response {
  data?: {
    viewer: {
      accounts: {
        totals: Group<never>[];
        daily: Group<{ date: string }>[];
        pages: Group<{ requestPath: string }>[];
        countries: Group<{ countryName: string }>[];
        referrers: Group<{ refererHost: string }>[];
      }[];
    };
  };
  errors?: { message: string }[];
}

const ranked = <D>(groups: Group<D>[], pick: (d: D) => string, empty: string): Ranked[] =>
  groups.map((g) => ({ label: g.dimensions ? pick(g.dimensions) || empty : empty, views: g.count, visits: g.sum.visits }));

export function parseAnalytics(response: Response): WebAnalytics {
  if (response.errors?.length) throw new Error(response.errors.map((e) => e.message).join("; "));
  const account = response.data?.viewer.accounts[0];
  if (!account) throw new Error("Cloudflare returned no account data. Check CF_ACCOUNT_ID.");
  const total = account.totals[0];
  return {
    views: total?.count ?? 0,
    visits: total?.sum.visits ?? 0,
    daily: account.daily.map((g) => ({ date: g.dimensions?.date ?? "", views: g.count, visits: g.sum.visits })),
    pages: ranked(account.pages, (d) => d.requestPath, "(unknown)"),
    countries: ranked(account.countries, (d) => d.countryName, "Unknown"),
    referrers: ranked(account.referrers, (d) => d.refererHost, "Direct"),
  };
}

export async function fetchWebAnalytics(config: AnalyticsConfig, days: number, now = new Date()): Promise<WebAnalytics> {
  const since = new Date(now.getTime() - days * 86_400_000);
  const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${config.apiToken}` },
    body: JSON.stringify({
      query: QUERY,
      variables: {
        accountTag: config.accountId,
        filter: { siteTag: config.siteTag, datetime_geq: since.toISOString(), datetime_leq: now.toISOString() },
      },
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Cloudflare Analytics API returned ${res.status}`);
  return parseAnalytics((await res.json()) as Response);
}

/** One entry per UTC day for the last `days` days (oldest first), with zeros where Cloudflare returned nothing. */
export function fillDays(daily: WebAnalytics["daily"], days: number, now = new Date()): WebAnalytics["daily"] {
  const byDate = new Map(daily.map((d) => [d.date, d]));
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: days + 1 }, (_, i) => {
    const date = new Date(end - (days - i) * 86_400_000).toISOString().slice(0, 10);
    return byDate.get(date) ?? { date, views: 0, visits: 0 };
  });
}

/** "BD" → "Bangladesh". Falls back to the raw label for anything that isn't a region code ("Unknown", "T1"). */
export function countryName(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return code;
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
