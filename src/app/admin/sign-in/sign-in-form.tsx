"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Messages for Better Auth's sign-in responses. */
function messageFor(status: number, code: string | undefined): string {
  if (status === 429) return "Too many attempts. Wait a few minutes, then try again.";
  if (code === "not_allowed") return "This account no longer has access. Ask an Owner.";
  if (status === 401 || code === "INVALID_EMAIL_OR_PASSWORD") return "Wrong email or password.";
  return "Sign-in didn't work. Please try again.";
}

export function SignInForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: data.get("email"), password: data.get("password"), rememberMe: true }),
      });
      if (response.ok) {
        router.push("/admin");
        router.refresh();
        return;
      }
      const body = (await response.json().catch(() => null)) as { code?: string } | null;
      setError(messageFor(response.status, body?.code));
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    }
    setPending(false);
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {error && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="space-y-1">
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <Input id="email" name="email" type="email" autoComplete="username" required disabled={pending} />
      </div>
      <div className="space-y-1">
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required disabled={pending} />
      </div>
      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">Forgot your password? Ask an Owner to set a new one.</p>
    </form>
  );
}
