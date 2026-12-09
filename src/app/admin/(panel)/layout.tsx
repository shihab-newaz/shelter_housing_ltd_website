import Link from "next/link";
import type { ReactNode } from "react";
import { logo } from "@/assets/Logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/server/auth/session";
import { signOutOfAdmin } from "../actions";
import { AdminNav } from "./nav";

export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
          <Link href="/admin" className="flex items-center gap-2">
            {/* The logo is white: it sits on the brand green, as in the site's navbar. */}
            <span className="rounded-md bg-primary px-3 py-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo} alt="" className="h-8 w-auto" />
            </span>
            <span className="font-display text-lg font-semibold">Admin</span>
          </Link>
          <AdminNav role={session.role} />
          <div className="ml-auto flex items-center gap-3 text-sm">
            <Link href="/admin/account" className="text-muted-foreground hover:underline" title="Account and password">
              <span className="hidden sm:inline">{session.email}</span>
              <span className="sm:hidden">Account</span>
            </Link>
            <Badge variant={session.role === "owner" ? "default" : "secondary"}>
              {session.role === "owner" ? "Owner" : "Admin"}
            </Badge>
            <form action={signOutOfAdmin}>
              <Button type="submit" variant="ghost" size="sm">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
