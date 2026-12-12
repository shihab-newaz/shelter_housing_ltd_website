import { cookies } from "next/headers";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Shelter Admin" },
  robots: { index: false, follow: false },
};

// Admin pages depend on the signed-in user: never prerender or cache them.
export const dynamic = "force-dynamic";

export default async function AdminRootLayout({ children }: { children: ReactNode }) {
  const dark = (await cookies()).get("admin-theme")?.value === "dark";
  return (
    <div className={cn("admin-root min-h-screen bg-canvas font-sans text-foreground", dark && "dark")}>{children}</div>
  );
}
