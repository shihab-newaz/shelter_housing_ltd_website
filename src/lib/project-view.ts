import { logoMain } from "@/assets/Logo";
import { mediaUrl } from "@/lib/media";
import type { PublicProject } from "@/server/services/projects";
import { ProjectStatus, type Project } from "@/types/project";

/** Shapes a published project for the public UI, resolving R2 keys to URLs. */
export function toProjectView(project: PublicProject): Project {
  const cover = project.images[0];

  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    location: project.location,
    status: project.status as ProjectStatus,
    // Projects without photos yet (e.g. upcoming) show the company logo, as before.
    image: cover ? mediaUrl(cover.key) : logoMain,
    landArea: project.landArea ?? undefined,
    buildingHeight: project.buildingHeight ?? undefined,
    flatSizes: project.flatSizes,
    units: project.units ?? undefined,
    completionDate: project.completionDate ?? undefined,
    brochureUrl: project.brochureKey ? mediaUrl(project.brochureKey) : undefined,
    details: {
      elevator: project.elevator ?? undefined,
      parking: project.parking ?? undefined,
      floors: project.floors ?? undefined,
      fullAddress: project.fullAddress ?? undefined,
    },
  };
}
