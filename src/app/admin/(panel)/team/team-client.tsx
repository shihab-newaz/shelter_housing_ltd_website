"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ROLE_LABELS } from "@/lib/admin-access";
import type { AdminRole } from "@/server/db/schema";

export interface TeamEntry {
  email: string;
  role: AdminRole;
  addedBy: string | null;
  addedAt: string;
  name: string | null;
}

type ApiResult = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> };

async function callApi(path: string, init: RequestInit): Promise<ApiResult> {
  try {
    const response = await fetch(path, { ...init, headers: { "content-type": "application/json", ...init.headers } });
    if (response.ok) return { ok: true };
    const body = (await response.json().catch(() => ({}))) as { error?: string; fieldErrors?: Record<string, string> };
    if (response.status === 401) return { ok: false, error: "Your session has ended. Please sign in again." };
    return { ok: false, error: body.error ?? "Something went wrong. Please try again.", fieldErrors: body.fieldErrors };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}

const memberPath = (email: string) => `/api/admin/admins/${encodeURIComponent(email)}`;

const selectClass =
  "h-9 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

export function AddPersonForm() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminRole>("admin");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await callApi("/api/admin/admins", { method: "POST", body: JSON.stringify({ email, role }) });
      if ("error" in result) {
        setError(result.fieldErrors?.email ?? result.fieldErrors?.role ?? result.error);
        return;
      }
      setError(null);
      setEmail("");
      setRole("admin");
      toast({ title: "Added", description: `${email.trim().toLowerCase()} can now sign in.` });
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="rounded-lg border bg-background p-4 shadow-card">
      <h2 className="font-semibold">Add a person</h2>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex-1">
          <label htmlFor="new-email" className="sr-only">
            Google account email
          </label>
          <Input
            id="new-email"
            type="email"
            placeholder="name@gmail.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "new-email-error" : undefined}
            disabled={pending}
            required
          />
          {error && (
            <p id="new-email-error" className="mt-1 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <label htmlFor="new-role" className="sr-only">
          Role
        </label>
        <select
          id="new-role"
          className={`${selectClass} h-10`}
          value={role}
          onChange={(event) => setRole(event.target.value as AdminRole)}
          disabled={pending}
        >
          <option value="admin">{ROLE_LABELS.admin}</option>
          <option value="owner">{ROLE_LABELS.owner}</option>
        </select>
        <Button type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add"}
        </Button>
      </div>
    </form>
  );
}

export function TeamTable({ entries, currentEmail }: { entries: TeamEntry[]; currentEmail: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-background shadow-card">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/50 text-left text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">Person</th>
            <th className="px-4 py-2 font-medium">Role</th>
            <th className="px-4 py-2 font-medium">Added</th>
            <th className="px-4 py-2">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <TeamRow key={entry.email} entry={entry} isYou={entry.email === currentEmail} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TeamRow({ entry, isYou }: { entry: TeamEntry; isYou: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  function run(init: RequestInit, done: string) {
    startTransition(async () => {
      const result = await callApi(memberPath(entry.email), init);
      if ("error" in result) {
        toast({ title: "Not changed", description: result.error, variant: "destructive" });
      } else {
        toast({ title: done });
        if (isYou) {
          // Removing or demoting yourself changes what you can see.
          router.push("/admin");
          router.refresh();
          return;
        }
      }
      setConfirming(false);
      router.refresh();
    });
  }

  const added = new Date(entry.addedAt).toLocaleDateString("en-GB", { dateStyle: "medium" });

  return (
    <tr className="border-b last:border-0">
      <td className="px-4 py-3">
        <div className="font-medium">
          {entry.name ?? entry.email}
          {isYou && (
            <Badge variant="outline" className="ml-2 align-middle">
              You
            </Badge>
          )}
        </div>
        {entry.name && <div className="text-muted-foreground">{entry.email}</div>}
        {!entry.name && <div className="text-muted-foreground">Hasn&apos;t signed in yet</div>}
      </td>
      <td className="px-4 py-3">
        <label htmlFor={`role-${entry.email}`} className="sr-only">
          Role for {entry.email}
        </label>
        <select
          id={`role-${entry.email}`}
          className={selectClass}
          value={entry.role}
          disabled={pending}
          onChange={(event) =>
            run(
              { method: "PATCH", body: JSON.stringify({ role: event.target.value }) },
              `${entry.email} is now ${ROLE_LABELS[event.target.value as AdminRole]}`,
            )
          }
        >
          <option value="admin">{ROLE_LABELS.admin}</option>
          <option value="owner">{ROLE_LABELS.owner}</option>
        </select>
      </td>
      <td className="px-4 py-3 text-muted-foreground">
        {added}
        {entry.addedBy && <div className="text-xs">by {entry.addedBy}</div>}
      </td>
      <td className="px-4 py-3 text-right">
        {confirming ? (
          <span className="inline-flex items-center gap-2">
            <span className="text-muted-foreground">{isYou ? "Remove yourself?" : "Remove and sign out?"}</span>
            <Button size="sm" variant="destructive" disabled={pending} onClick={() => run({ method: "DELETE" }, `Removed ${entry.email}`)}>
              {pending ? "Removing…" : "Remove"}
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </span>
        ) : (
          <Button size="sm" variant="ghost" className="text-destructive" disabled={pending} onClick={() => setConfirming(true)}>
            Remove
          </Button>
        )}
      </td>
    </tr>
  );
}
