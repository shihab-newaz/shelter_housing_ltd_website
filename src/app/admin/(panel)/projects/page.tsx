import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { mediaUrl } from "@/lib/media";
import { projectAdminDeps } from "@/server/app-deps";
import { requireAdmin } from "@/server/auth/session";
import { listAllProjects } from "@/server/services/project-admin";
import { ProjectsTable } from "./projects-table";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const session = await requireAdmin();
  const projects = await listAllProjects(projectAdminDeps(), session);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Projects</h1>
          <p className="mt-1 text-muted-foreground">
            Drafts are only visible here. On the site, featured projects come first, then this order.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/projects/new">New project</Link>
        </Button>
      </div>

      <ProjectsTable
        projects={projects.map((project) => ({
          id: project.id,
          slug: project.slug,
          title: project.title,
          location: project.location,
          status: project.status,
          published: project.published,
          featured: project.featured,
          coverUrl: project.coverKey ? mediaUrl(project.coverKey) : null,
        }))}
      />
    </div>
  );
}
