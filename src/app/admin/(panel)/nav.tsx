"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminRole } from "@/server/db/schema";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  /** Shown only to this role and above. */
  role: AdminRole;
}

// Sections are added here as they are built.
const ITEMS: NavItem[] = [
  { href: "/admin", label: "Overview", role: "admin" },
  { href: "/admin/inquiries", label: "Inquiries", role: "admin" },
  { href: "/admin/projects", label: "Projects", role: "admin" },
  { href: "/admin/testimonials", label: "Testimonials", role: "admin" },
  { href: "/admin/activity", label: "Activity", role: "admin" },
  { href: "/admin/team", label: "Team", role: "owner" },
];

export function AdminNav({ role }: { role: AdminRole }) {
  const pathname = usePathname();
  const items = ITEMS.filter((item) => item.role === "admin" || role === "owner");

  return (
    <nav aria-label="Admin" className="flex items-center gap-1 text-sm">
      {items.map((item) => {
        const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 transition-colors hover:bg-muted",
              active ? "bg-muted font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
