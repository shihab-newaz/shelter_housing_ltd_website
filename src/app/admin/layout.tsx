import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Shelter Admin" },
  robots: { index: false, follow: false },
};

// Admin pages depend on the signed-in user: never prerender or cache them.
export const dynamic = "force-dynamic";

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-muted/40 font-sans text-foreground">{children}</div>;
}
