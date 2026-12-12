import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { countInquiriesByStatus } from "@/server/services/inquiry-inbox";
import { signOutOfAdmin } from "../actions";
import { AdminShell } from "./_shell/admin-shell";

export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin();
  const [jar, counts] = await Promise.all([cookies(), countInquiriesByStatus({ db: getDb() }, session)]);

  return (
    <AdminShell
      account={{ name: session.name ?? null, email: session.email, role: session.role }}
      newInquiries={counts.new}
      initialCollapsed={jar.get("admin-sidebar")?.value === "collapsed"}
      initialDark={jar.get("admin-theme")?.value === "dark"}
      signOutAction={signOutOfAdmin}
    >
      {children}
    </AdminShell>
  );
}
