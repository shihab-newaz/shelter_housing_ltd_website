"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BarChart3, Building2, ExternalLink, Home, Inbox, MessageSquareQuote, Users, type LucideIcon } from "lucide-react";
import { logo } from "@/assets/Logo";
import type { AdminRole } from "@/server/db/schema";
import { cn } from "@/lib/utils";
import type { AccountInfo } from "./account";
import { AccountMenu } from "./account-menu";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown only to this role and above. */
  role: AdminRole;
}

const GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { href: "/admin", label: "Overview", icon: Home, role: "admin" },
      { href: "/admin/inquiries", label: "Inquiries", icon: Inbox, role: "admin" },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3, role: "admin" },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/admin/projects", label: "Projects", icon: Building2, role: "admin" },
      { href: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote, role: "admin" },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/admin/activity", label: "Activity", icon: Activity, role: "admin" },
      { href: "/admin/team", label: "Team", icon: Users, role: "owner" },
    ],
  },
];

export function Sidebar({
  account,
  newInquiries,
  collapsed,
  showSiteLink,
  dark,
  onToggleTheme,
  signOutAction,
  onNavigate,
}: {
  account: AccountInfo;
  newInquiries: number;
  collapsed: boolean;
  /** The mobile drawer carries the "View live site" link; on desktop it lives in the header. */
  showSiteLink: boolean;
  dark: boolean;
  onToggleTheme(): void;
  signOutAction: () => Promise<void>;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const groups = GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.role === "admin" || account.role === "owner"),
  })).filter((group) => group.items.length > 0);

  return (
    <nav aria-label="Admin" className="flex h-full flex-col gap-4 p-3">
      <Link
        href="/admin"
        aria-label="Shelter Housing admin, overview"
        onClick={onNavigate}
        className={cn("flex h-10 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", collapsed && "justify-center")}
      >
        {/* The logo is white: it sits on the brand tile, as in the site's navbar. */}
        <span className={cn("flex h-10 flex-none items-center justify-center rounded-lg bg-tile", collapsed ? "w-10" : "px-3")}>
          {collapsed ? (
            // The rail is square: crop the wordmark to its "S" mark (the left quarter of the image).
            <span className="block h-5 w-[21px] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo} alt="" className="h-5 max-w-none" />
            </span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="h-6 w-auto" />
          )}
        </span>
      </Link>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
        {groups.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            {!collapsed && <div className="px-3 pb-1 text-xs font-medium text-muted-foreground">{group.label}</div>}
            {group.items.map((item) => {
              const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
              const badge = item.href === "/admin/inquiries" && newInquiries > 0 ? newInquiries : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-label={collapsed ? (badge ? `${item.label}, ${badge} new` : item.label) : undefined}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "relative flex h-11 items-center gap-3 rounded-md px-3 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    collapsed && "justify-center",
                    active && "bg-accent font-semibold shadow-[inset_2px_0_0_hsl(var(--sage))]",
                  )}
                >
                  <item.icon className="size-[18px] flex-none" strokeWidth={1.5} aria-hidden />
                  {!collapsed && <span className="flex-1">{item.label}</span>}
                  {badge > 0 && !collapsed && (
                    <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                      {badge > 99 ? "99+" : badge}
                    </span>
                  )}
                  {badge > 0 && collapsed && <span aria-hidden className="absolute right-2 top-2 size-2 rounded-full bg-primary" />}
                </Link>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        {showSiteLink && (
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="flex h-11 items-center justify-center gap-2 rounded-md border bg-background font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ExternalLink className="size-4" strokeWidth={1.5} aria-hidden />
            View live site
          </a>
        )}
        <AccountMenu
          account={account}
          dark={dark}
          onToggleTheme={onToggleTheme}
          signOutAction={signOutAction}
          variant="card"
          compact={collapsed}
        />
      </div>
    </nav>
  );
}
