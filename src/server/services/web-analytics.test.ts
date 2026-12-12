import { describe, expect, it } from "vitest";
import { analyticsConfigFromEnv, countryName, fillDays, parseAnalytics } from "./web-analytics";

describe("analyticsConfigFromEnv", () => {
  it("is null until all three variables are set", () => {
    expect(analyticsConfigFromEnv({ CF_ACCOUNT_ID: "a", CF_WEB_ANALYTICS_SITE_TAG: "b" })).toBeNull();
    expect(analyticsConfigFromEnv({ CF_ACCOUNT_ID: "a", CF_WEB_ANALYTICS_SITE_TAG: "b", CF_ANALYTICS_API_TOKEN: "c" })).toEqual({
      accountId: "a",
      siteTag: "b",
      apiToken: "c",
    });
  });
});

describe("parseAnalytics", () => {
  it("maps groups and labels empty dimensions", () => {
    const result = parseAnalytics({
      data: {
        viewer: {
          accounts: [
            {
              totals: [{ count: 10, sum: { visits: 4 } }],
              daily: [{ count: 10, sum: { visits: 4 }, dimensions: { date: "2026-12-01" } }],
              pages: [{ count: 7, sum: { visits: 3 }, dimensions: { requestPath: "/" } }],
              countries: [],
              referrers: [{ count: 2, sum: { visits: 1 }, dimensions: { refererHost: "" } }],
            },
          ],
        },
      },
    });
    expect(result.views).toBe(10);
    expect(result.pages[0]).toEqual({ label: "/", views: 7, visits: 3 });
    expect(result.referrers[0].label).toBe("Direct");
  });

  it("throws on GraphQL errors", () => {
    expect(() => parseAnalytics({ errors: [{ message: "denied" }] })).toThrow("denied");
  });
});

describe("fillDays", () => {
  it("returns every day through today, oldest first, with zeros for gaps", () => {
    const now = new Date("2026-12-13T10:00:00Z");
    const result = fillDays([{ date: "2026-12-12", views: 5, visits: 3 }], 2, now);
    expect(result.map((d) => d.date)).toEqual(["2026-12-11", "2026-12-12", "2026-12-13"]);
    expect(result.map((d) => d.views)).toEqual([0, 5, 0]);
  });
});

describe("countryName", () => {
  it("expands region codes and leaves other labels alone", () => {
    expect(countryName("BD")).toBe("Bangladesh");
    expect(countryName("Unknown")).toBe("Unknown");
  });
});
