import { PHONE_NUMBER_MAIN } from "@/constants/contacts";
import { socialLinks } from "@/constants/footer";

export const SITE_URL = "https://www.shelterhousinglimited.com";
export const SITE_NAME = "Shelter Housing Ltd.";
export const DEFAULT_TITLE = "Shelter Housing Ltd. | Premium Real Estate Development";
export const DEFAULT_DESCRIPTION =
  "Crafting Luxury Living Since 2006. Shelter Housing Bangladesh has been a pioneer in premium real estate development within Dhaka for nearly three decades.";
export const DEFAULT_OG_IMAGE = "/og-image.jpg";

/** schema.org Organization data rendered as JSON-LD on every page. */
export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/android-chrome-512x512.png`,
    sameAs: socialLinks.filter((link) => link.href.startsWith("http")).map((link) => link.href),
    contactPoint: {
      "@type": "ContactPoint",
      telephone: PHONE_NUMBER_MAIN,
      contactType: "customer service",
    },
    description: DEFAULT_DESCRIPTION,
  };
}

/** Serialises JSON-LD so it is safe to inline in a <script> tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
