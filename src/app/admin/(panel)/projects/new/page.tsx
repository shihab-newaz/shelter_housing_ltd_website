import type { Metadata } from "next";
import { requireAdmin } from "@/server/auth/session";
import { PageHeader } from "../../page-header";
import { EMPTY_PROJECT, ProjectForm } from "../project-form";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <PageHeader title="New project" description="It starts as a draft. Publish it when it’s ready" />
      <ProjectForm initial={EMPTY_PROJECT} slugLocked={false} />
    </div>
  );
}
