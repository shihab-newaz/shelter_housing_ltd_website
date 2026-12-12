import { describe, expect, it } from "vitest";
import { organizationJsonLd, serializeJsonLd, SITE_URL } from "@/lib/site";

describe("organization JSON-LD", () => {
  it("describes the company with absolute URLs and only http(s) social profiles", () => {
    const data = organizationJsonLd();

    expect(data["@type"]).toBe("RealEstateAgent");
    expect(data.address.addressCountry).toBe("BD");
    expect(data.openingHoursSpecification[0].dayOfWeek).toHaveLength(6);
    expect(data.url).toBe(SITE_URL);
    expect(data.logo.startsWith(SITE_URL)).toBe(true);
    expect(data.sameAs.length).toBeGreaterThan(0);
    expect(data.sameAs.every((href) => href.startsWith("http"))).toBe(true);
  });

  it("cannot break out of the inline script tag", () => {
    const html = serializeJsonLd({ text: "</script><script>alert(1)</script>" });

    expect(html).not.toContain("</script>");
    expect(JSON.parse(html).text).toBe("</script><script>alert(1)</script>");
  });
});
