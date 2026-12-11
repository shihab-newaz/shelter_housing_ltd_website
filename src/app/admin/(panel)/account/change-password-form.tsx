"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { MIN_PASSWORD_LENGTH, PASSWORD_HINT, passwordSchema } from "@/lib/password-rules";

/** Uses Better Auth's change-password endpoint; other devices are signed out. */
export function ChangePasswordForm() {
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const currentPassword = String(data.get("current") ?? "");
    const newPassword = String(data.get("new") ?? "");

    const check = passwordSchema.safeParse(newPassword);
    if (!check.success) return setError(check.error.issues[0]?.message ?? "Choose a different password.");
    if (newPassword !== data.get("confirm")) return setError("The new passwords don't match.");

    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions: true }),
      });
      if (response.ok) {
        form.reset();
        toast({ title: "Password changed", description: "You've been signed out on your other devices." });
      } else if (response.status === 429) {
        setError("Too many attempts. Wait a few minutes, then try again.");
      } else if (response.status === 400 || response.status === 401) {
        setError("Your current password isn't right.");
      } else {
        setError("The password wasn't changed. Please try again.");
      }
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    }
    setPending(false);
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      {error && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="space-y-1">
        <label htmlFor="current" className="text-sm font-medium">
          Current password
        </label>
        <Input id="current" name="current" type="password" autoComplete="current-password" required disabled={pending} />
      </div>
      <div className="space-y-1">
        <label htmlFor="new" className="text-sm font-medium">
          New password
        </label>
        <Input
          id="new"
          name="new"
          type="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
          disabled={pending}
          aria-describedby="new-hint"
        />
        <p id="new-hint" className="text-xs text-muted-foreground">
          {PASSWORD_HINT}
        </p>
      </div>
      <div className="space-y-1">
        <label htmlFor="confirm" className="text-sm font-medium">
          New password again
        </label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required disabled={pending} />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}
