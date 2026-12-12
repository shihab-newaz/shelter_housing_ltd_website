import { PHONE_NUMBER_MAIN } from "@/constants/contacts";
import { socialLinks } from "@/constants/footer";

export const SITE_URL = "https://www.shelterhousinglimited.com";
export const SITE_NAME = "Shelter Housing Ltd.";
export const DEFAULT_TITLE =
  "Shelter Housing Ltd. | Premium Real Estate Development";
export const DEFAULT_DESCRIPTION =
  "Crafting Luxury Living Since 2006. Shelter Housing Bangladesh has been a pioneer in premium real estate development within Dhaka for nearly three decades.";
export const DEFAULT_OG_IMAGE = "/og-image.jpg";

/** Stable id so project pages can point back to the company. */
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;

/** schema.org real-estate business data rendered as JSON-LD on every page. */
export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    "@id": ORGANIZATION_ID,
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/android-chrome-512x512.png`,
    image: `${SITE_URL}${DEFAULT_OG_IMAGE}`,
    description: DEFAULT_DESCRIPTION,
    email: "shelterhousinglimited@gmail.com",
    telephone: PHONE_NUMBER_MAIN,
    foundingDate: "2006",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Level 7, Grameen Banglar Akshay Tower, 51 Madani Ave",
      addressLocality: "Dhaka",
      postalCode: "1212",
      addressCountry: "BD",
    },
    areaServed: { "@type": "City", name: "Dhaka" },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Saturday",
          "Sunday",
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
        ],
        opens: "10:00",
        closes: "17:00",
      },
    ],
    sameAs: socialLinks
      .filter((link) => link.href.startsWith("http"))
      .map((link) => link.href),
    contactPoint: {
      "@type": "ContactPoint",
      telephone: PHONE_NUMBER_MAIN,
      contactType: "customer service",
      areaServed: "BD",
      availableLanguage: ["en", "bn"],
    },
  };
}

/** Serialises JSON-LD so it is safe to inline in a <script> tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
