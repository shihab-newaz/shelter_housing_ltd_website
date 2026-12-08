import { SITE_NAME } from "@/lib/site";

interface DescribableProject {
  title: string;
  location: string;
  status: string;
  landArea: string | null;
  buildingHeight: string | null;
  flatSizes: string[];
}

const isKnown = (value: string | null | undefined): value is string => !!value && value.trim() !== "" && value !== "TBD";

/** Meta description for a project page, built only from facts that are actually known. */
export function projectDescription(project: DescribableProject): string {
  const article = /^[aeiou]/i.test(project.status) ? "an" : "a";
  const where = isKnown(project.location) ? ` in ${project.location}` : "";
  const lead = `${project.title} is ${article} ${project.status} residential project by ${SITE_NAME}${where}`;
  const parts = [`${lead.replace(/\.+$/, "")}.`];
  if (isKnown(project.landArea)) parts.push(`Land area: ${project.landArea}.`);
  if (isKnown(project.buildingHeight)) parts.push(`Building: ${project.buildingHeight}.`);
  const sizes = project.flatSizes.filter(isKnown);
  if (sizes.length > 0) parts.push(`Flat sizes: ${sizes.join(", ")}.`);
  return parts.join(" ");
}
