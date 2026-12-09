import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { projectAdminDeps } from "@/server/app-deps";
import { requireAdmin } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { getProjectForEdit } from "@/server/services/project-admin";
import { listProjectImages } from "@/server/services/project-media";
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin/projects" className="text-sm text-muted-foreground hover:underline">
            ← Projects
          </Link>
          <h1 className="mt-1 flex items-center gap-3 font-display text-3xl font-semibold">
            {project.title}
            {project.published ? <Badge>Published</Badge> : <Badge variant="outline">Draft</Badge>}
          </h1>
        </div>
        <ProjectActions id={project.id} title={project.title} slug={project.slug} published={project.published} />
      </div>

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
