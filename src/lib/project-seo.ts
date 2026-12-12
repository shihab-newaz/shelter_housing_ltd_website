import { ORGANIZATION_ID, SITE_NAME, SITE_URL } from "@/lib/site";

interface DescribableProject {
  title: string;
  location: string;
  status: string;
  landArea: string | null;
  buildingHeight: string | null;
  flatSizes: string[];
}

const isKnown = (value: string | null | undefined): value is string =>
  !!value && value.trim() !== "" && value !== "TBD";

/** Meta description for a project page, built only from facts that are actually known. */
export function projectDescription(project: DescribableProject): string {
  const article = /^[aeiou]/i.test(project.status) ? "an" : "a";
  const where = isKnown(project.location) ? ` in ${project.location}` : "";
  const lead = `${project.title} is ${article} ${project.status} residential project by ${SITE_NAME}${where}`;
  const parts = [`${lead.replace(/\.+$/, "")}.`];
  if (isKnown(project.landArea)) parts.push(`Land area: ${project.landArea}.`);
  if (isKnown(project.buildingHeight))
    parts.push(`Building: ${project.buildingHeight}.`);
  const sizes = project.flatSizes.filter(isKnown);
  if (sizes.length > 0) parts.push(`Flat sizes: ${sizes.join(", ")}.`);
  return parts.join(" ");
}

interface ProjectForJsonLd extends DescribableProject {
  slug: string;
  fullAddress: string | null;
  units: number | null;
}

/** schema.org data for a project page: the building itself plus a breadcrumb trail. */
export function projectJsonLd(project: ProjectForJsonLd, imageUrls: string[]) {
  const url = `${SITE_URL}/projects/${project.slug}`;
  const absolute = (src: string) =>
    src.startsWith("http") ? src : `${SITE_URL}${src}`;

  const complex = {
    "@type": "ApartmentComplex",
    "@id": `${url}#project`,
    name: project.title,
    url,
    description: projectDescription(project),
    ...(imageUrls.length > 0 && { image: imageUrls.map(absolute) }),
    address: {
      "@type": "PostalAddress",
      ...(isKnown(project.fullAddress) && {
        streetAddress: project.fullAddress,
      }),
      ...(isKnown(project.location) && { addressLocality: project.location }),
      addressCountry: "BD",
    },
    ...(project.units &&
      project.units > 0 && { numberOfAccommodationUnits: project.units }),
    provider: { "@id": ORGANIZATION_ID },
  };
  const breadcrumbs = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: project.title, item: url },
    ],
  };

  return {
    "@context": "https://schema.org",
    "@graph": [complex, breadcrumbs] as const,
  };
}
