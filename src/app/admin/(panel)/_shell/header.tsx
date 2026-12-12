"use client";

import { usePathname } from "next/navigation";
import { ExternalLink, Menu, PanelLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AccountInfo } from "./account";
import { AccountMenu } from "./account-menu";
import { useCrumb } from "./crumb";

const SECTIONS: Record<string, string> = {
  inquiries: "Inquiries",
  projects: "Projects",
  testimonials: "Testimonials",
  activity: "Activity",
  team: "Team",
  account: "Account",
};

export function Header({
  account,
  dark,
  onToggleTheme,
  signOutAction,
  onToggleSidebar,
  onOpenDrawer,
}: {
  account: AccountInfo;
  dark: boolean;
  onToggleTheme(): void;
  signOutAction: () => Promise<void>;
  onToggleSidebar(): void;
  onOpenDrawer(): void;
}) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean).slice(1); // drop "admin"
  const section = segments[0] ? (SECTIONS[segments[0]] ?? "Admin") : "Overview";
  const named = useCrumb();
  const page = named ?? (segments[1] === "new" ? "New" : null);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background px-4 sm:px-5">
      <Button variant="secondary" size="icon" className="h-11 w-11 lg:hidden" aria-label="Open menu" onClick={onOpenDrawer}>
        <Menu className="size-[18px]" strokeWidth={1.5} />
      </Button>
      <Button variant="secondary" size="icon" className="hidden h-11 w-11 lg:inline-flex" aria-label="Toggle sidebar" onClick={onToggleSidebar}>
        <PanelLeft className="size-[18px]" strokeWidth={1.5} />
      </Button>

      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 whitespace-nowrap text-muted-foreground">
        <span className="hidden sm:inline">Admin</span>
        <span aria-hidden className="hidden sm:inline">
          /
        </span>
        <span className={page ? "hidden font-medium text-foreground sm:inline" : "font-medium text-foreground"}>{section}</span>
        {page && (
          <>
            <span aria-hidden className="hidden sm:inline">
              /
            </span>
            <span className="truncate font-medium text-foreground" aria-current="page">
              {page}
            </span>
          </>
        )}
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <Button variant="secondary" className="hidden h-11 sm:inline-flex" asChild>
          <a href="/" target="_blank" rel="noreferrer">
            <ExternalLink strokeWidth={1.5} aria-hidden />
            View site
          </a>
        </Button>
        <AccountMenu account={account} dark={dark} onToggleTheme={onToggleTheme} signOutAction={signOutAction} variant="avatar" />
      </div>
    </header>
  );
}
