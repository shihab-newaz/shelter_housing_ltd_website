import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { projectAdminDeps } from "@/server/app-deps";
import { requireAdmin } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { getProjectForEdit } from "@/server/services/project-admin";
import { listProjectImages } from "@/server/services/project-media";
import { Crumb } from "../../_shell/crumb";
import { PageHeader } from "../../page-header";
import { PublishBadge } from "../../publish-badge";
import { ProjectForm } from "../project-form";
import { ProjectActions } from "./project-actions";
import { ProjectBrochure, ProjectPhotos } from "./project-media";

export const metadata: Metadata = { title: "Edit project" };

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  const { id } = await params;
  const project = await getProjectForEdit(projectAdminDeps(), session, id).catch((error) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  const images = await listProjectImages(projectAdminDeps(), session, id);

  return (
    <div className="space-y-6">
      <Crumb label={project.title} />
      <PageHeader
        title={project.title}
        badge={<PublishBadge published={project.published} />}
        description="Changes appear on the public site after you publish"
        actions={<ProjectActions id={project.id} title={project.title} slug={project.slug} published={project.published} />}
      />

      <ProjectForm
        // Remount after a save so the form shows exactly what the server stored.
        key={project.updatedAt.toISOString()}
        projectId={project.id}
        slugLocked={project.slugLocked}
        published={project.published}
        initial={{
          title: project.title,
          slug: project.slug,
          location: project.location,
          status: project.status,
          featured: project.featured,
          landArea: project.landArea ?? "",
          buildingHeight: project.buildingHeight ?? "",
          floors: project.floors ?? "",
          units: project.units === null ? "" : String(project.units),
          completionDate: project.completionDate ?? "",
          elevator: project.elevator ?? "",
          parking: project.parking ?? "",
          fullAddress: project.fullAddress ?? "",
          flatSizes: project.flatSizes,
        }}
      />

      <ProjectPhotos projectId={project.id} images={images} />
      <ProjectBrochure projectId={project.id} brochureKey={project.brochureKey} />
    </div>
  );
}
