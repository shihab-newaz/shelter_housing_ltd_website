"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ROLE_LABELS } from "@/lib/admin-access";
import { MIN_PASSWORD_LENGTH, PASSWORD_HINT } from "@/lib/password-rules";
import type { AdminRole } from "@/server/db/schema";
import { callApi } from "../api-client";
import { selectClass } from "../styles";

export interface TeamEntry {
  email: string;
  role: AdminRole;
  addedBy: string | null;
  addedAt: string;
  name: string | null;
}

const memberPath = (email: string) => `/api/admin/admins/${encodeURIComponent(email)}`;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-sm text-destructive">
      {message}
    </p>
  );
}

export function AddPersonForm() {
  const router = useRouter();
  const { toast } = useToast();
  const empty = { name: "", email: "", password: "", role: "admin" as AdminRole };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const set = (field: keyof typeof empty) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  function submit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await callApi("/api/admin/admins", { method: "POST", body: JSON.stringify(form) });
      if ("error" in result) {
        setErrors(result.fieldErrors ?? { form: result.error });
        return;
      }
      setErrors({});
      setForm(empty);
      toast({
        title: "Added",
        description: `${form.email.trim().toLowerCase()} can now sign in. Send them their password privately; they can change it under Account.`,
      });
      router.refresh();
    });
  }

  const describedBy = (field: string) => (errors[field] ? `new-${field}-error` : undefined);

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border bg-background p-4 shadow-card">
      <h2 className="font-semibold">Add a person</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="new-name" className="text-sm font-medium">
            Name
          </label>
          <Input id="new-name" value={form.name} onChange={set("name")} disabled={pending} required aria-describedby={describedBy("name")} />
          <FieldError id="new-name-error" message={errors.name} />
        </div>
        <div>
          <label htmlFor="new-email" className="text-sm font-medium">
            Email
          </label>
          <Input
            id="new-email"
            type="email"
            autoComplete="off"
            value={form.email}
            onChange={set("email")}
            disabled={pending}
            required
            aria-describedby={describedBy("email")}
          />
          <FieldError id="new-email-error" message={errors.email} />
        </div>
        <div>
          <label htmlFor="new-password" className="text-sm font-medium">
            Starting password
          </label>
          <Input
            id="new-password"
            type="text"
            autoComplete="new-password"
            spellCheck={false}
            minLength={MIN_PASSWORD_LENGTH}
            value={form.password}
            onChange={set("password")}
            disabled={pending}
            required
            aria-describedby={errors.password ? "new-password-error" : "new-password-hint"}
          />
          {errors.password ? (
            <FieldError id="new-password-error" message={errors.password} />
          ) : (
            <p id="new-password-hint" className="mt-1 text-xs text-muted-foreground">
              {PASSWORD_HINT}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="new-role" className="text-sm font-medium">
            Role
          </label>
          <select
            id="new-role"
            className={`${selectClass} block h-10 w-full`}
            value={form.role}
            onChange={set("role")}
            disabled={pending}
          >
            <option value="admin">{ROLE_LABELS.admin}: projects, testimonials, inquiries</option>
            <option value="owner">{ROLE_LABELS.owner}: also manages the team</option>
          </select>
        </div>
      </div>
      {errors.form && <p className="text-sm text-destructive">{errors.form}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add person"}
      </Button>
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
  const [mode, setMode] = useState<"idle" | "remove" | "password">("idle");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  function run(path: string, init: RequestInit, done: string) {
    startTransition(async () => {
      const result = await callApi(path, init);
      if ("error" in result) {
        if (init.method === "PUT") {
          setPasswordError(result.fieldErrors?.password ?? result.error);
          return;
        }
        toast({ title: "Not changed", description: result.error, variant: "destructive" });
      } else {
        toast({ title: done });
        if (isYou && init.method !== "PUT") {
          // Removing or demoting yourself changes what you can see.
          router.push("/admin");
          router.refresh();
          return;
        }
        if (isYou && init.method === "PUT") {
          // Setting your own password here signs you out everywhere, including this browser.
          router.push("/admin/sign-in");
          return;
        }
      }
      setMode("idle");
      setPassword("");
      setPasswordError(null);
      router.refresh();
    });
  }

  const added = new Date(entry.addedAt).toLocaleDateString("en-GB", { dateStyle: "medium" });

  return (
    <tr className="border-b align-top last:border-0">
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
              memberPath(entry.email),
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
        {mode === "remove" && (
          <span className="inline-flex items-center gap-2">
            <span className="text-muted-foreground">{isYou ? "Remove yourself?" : "Remove and sign out?"}</span>
            <Button
              size="sm"
              variant="destructive"
              disabled={pending}
              onClick={() => run(memberPath(entry.email), { method: "DELETE" }, `Removed ${entry.email}`)}
            >
              {pending ? "Removing…" : "Remove"}
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setMode("idle")}>
              Cancel
            </Button>
          </span>
        )}
        {mode === "password" && (
          <form
            className="ml-auto flex max-w-xs flex-col items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              run(
                `${memberPath(entry.email)}/password`,
                { method: "PUT", body: JSON.stringify({ password }) },
                `New password set for ${entry.email}. They've been signed out.`,
              );
            }}
          >
            <label htmlFor={`password-${entry.email}`} className="sr-only">
              New password for {entry.email}
            </label>
            <Input
              id={`password-${entry.email}`}
              type="text"
              autoComplete="new-password"
              spellCheck={false}
              placeholder="New password"
              minLength={MIN_PASSWORD_LENGTH}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={pending}
              required
            />
            {passwordError && <p className="text-left text-sm text-destructive">{passwordError}</p>}
            <span className="inline-flex gap-2">
              <Button size="sm" type="submit" disabled={pending}>
                {pending ? "Saving…" : "Set password"}
              </Button>
              <Button size="sm" type="button" variant="ghost" disabled={pending} onClick={() => setMode("idle")}>
                Cancel
              </Button>
            </span>
          </form>
        )}
        {mode === "idle" && (
          <span className="inline-flex gap-1">
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setMode("password")}>
              Set password
            </Button>
            <Button size="sm" variant="ghost" className="text-destructive" disabled={pending} onClick={() => setMode("remove")}>
              Remove
            </Button>
          </span>
        )}
      </td>
    </tr>
  );
}
