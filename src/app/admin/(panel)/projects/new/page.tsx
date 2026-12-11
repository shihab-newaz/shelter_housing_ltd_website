import type { Metadata } from "next";
import { requireAdmin } from "@/server/auth/session";
import { EMPTY_PROJECT, ProjectForm } from "../project-form";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">New project</h1>
        <p className="mt-1 text-muted-foreground">It starts as a draft. Publish it when it&apos;s ready.</p>
      </div>
      <ProjectForm initial={EMPTY_PROJECT} slugLocked={false} />
    </div>
  );
}
