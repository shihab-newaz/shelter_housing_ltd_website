"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { STATUS_LABELS } from "@/lib/project-form";
import type { ProjectStatusValue } from "@/lib/project-status";
import { cn } from "@/lib/utils";
import { callApi, isFailure } from "../api-client";
import { DataTable, THead, Td, Th, Tr, rowLinkClass } from "../data-table";
import { PublishBadge } from "../publish-badge";
import { cardClass } from "../styles";

export interface ProjectListItem {
  id: string;
  slug: string;
  title: string;
  location: string;
  status: ProjectStatusValue;
  published: boolean;
  featured: boolean;
  coverUrl: string | null;
}

export function ProjectsTable({ projects }: { projects: ProjectListItem[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  // Local copy so moves show instantly; replaced whenever the server sends a fresh list.
  const [rows, setRows] = useState(projects);
  const [source, setSource] = useState(projects);
  if (source !== projects) {
    setSource(projects);
    setRows(projects);
  }

  function act(path: string, init: RequestInit, done?: string) {
    startTransition(async () => {
      const result = await callApi(path, init);
      if (isFailure(result)) toast({ title: "Not saved", description: result.error, variant: "destructive" });
      else if (done) toast({ title: done });
      router.refresh();
    });
  }

  function move(index: number, by: -1 | 1) {
    const next = [...rows];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    setRows(next);
    act("/api/admin/projects/order", { method: "PUT", body: JSON.stringify({ ids: next.map((row) => row.id) }) });
  }

  if (rows.length === 0) {
    return (
      <div className={cn(cardClass, "p-10 text-center text-muted-foreground")}>
        No projects yet. <Link href="/admin/projects/new" className="text-primary underline">Create the first one</Link>.
      </div>
    );
  }

  return (
    <DataTable
      summary={
        <>
          <strong className="font-semibold text-foreground">{rows.length}</strong> {rows.length === 1 ? "project" : "projects"}, in the order shown on the site
        </>
      }
    >
      <THead>
        <Th className="w-24">Order</Th>
        <Th>Project</Th>
        <Th>Stage</Th>
        <Th>Visibility</Th>
        <Th>On the site</Th>
        <Th>Featured</Th>
        <Th srOnly>Actions</Th>
      </THead>
        <tbody>
          {rows.map((project, index) => (
            <Tr key={project.id}>
              <Td>
                <div className="flex gap-1">
                  <Button
                    size="icon"
                    variant="secondary"
                    className="h-8 w-8"
                    disabled={pending || index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`Move ${project.title} up`}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    size="icon"
                    variant="secondary"
                    className="h-8 w-8"
                    disabled={pending || index === rows.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`Move ${project.title} down`}
                  >
                    <ArrowDown />
                  </Button>
                </div>
              </Td>
              <Td>
                <div className="flex items-center gap-3">
                  {project.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={project.coverUrl} alt="" className="h-10 w-14 rounded object-cover" />
                  ) : (
                    <div className="h-10 w-14 rounded bg-muted" />
                  )}
                  <div>
                    <Link href={`/admin/projects/${project.id}`} className="font-medium hover:underline">
                      {project.title}
                    </Link>
                    <div className="text-muted-foreground">{project.location}</div>
                  </div>
                </div>
              </Td>
              <Td>{STATUS_LABELS[project.status]}</Td>
              <Td>
                <PublishBadge published={project.published} />
              </Td>
              <Td>
                <div className="flex items-center gap-2">
                  {project.published && (
                    <a
                      href={`/projects/${project.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-muted-foreground hover:text-foreground"
                      aria-label={`View ${project.title} on the site`}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={pending}
                    onClick={() =>
                      act(
                        `/api/admin/projects/${project.id}/${project.published ? "unpublish" : "publish"}`,
                        { method: "POST" },
                        project.published ? `${project.title} is now a draft` : `${project.title} is live`,
                      )
                    }
                  >
                    {project.published ? "Unpublish" : "Publish"}
                  </Button>
                </div>
              </Td>
              <Td>
                <Button
                  size="icon"
                  variant="secondary"
                  className="h-8 w-8"
                  disabled={pending}
                  aria-pressed={project.featured}
                  aria-label={project.featured ? `Unfeature ${project.title}` : `Feature ${project.title}`}
                  onClick={() =>
                    act(`/api/admin/projects/${project.id}/featured`, {
                      method: "PUT",
                      body: JSON.stringify({ featured: !project.featured }),
                    })
                  }
                >
                  <Star className={cn(project.featured ? "fill-gold text-gold" : "text-muted-foreground")} />
                </Button>
              </Td>
              <Td className="text-right">
                <Link href={`/admin/projects/${project.id}`} className={rowLinkClass} aria-label={`Edit ${project.title}`}>
                  Edit
                </Link>
              </Td>
            </Tr>
          ))}
        </tbody>
    </DataTable>
  );
}
