"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AccountInfo } from "./account";
import { CrumbProvider } from "./crumb";
import { Header } from "./header";
import { Sidebar } from "./sidebar";

const YEAR = 60 * 60 * 24 * 365;
const remember = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/admin; max-age=${YEAR}; samesite=lax`;
};

export function AdminShell({
  account,
  newInquiries,
  initialCollapsed,
  initialDark,
  signOutAction,
  children,
}: {
  account: AccountInfo;
  newInquiries: number;
  initialCollapsed: boolean;
  initialDark: boolean;
  signOutAction: () => Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [dark, setDark] = useState(initialDark);
  // The drawer is open for one path only, so navigating (even with Back) closes it.
  const [drawerFor, setDrawerFor] = useState<string | null>(null);
  const drawer = drawerFor === pathname;
  const setDrawer = useCallback((open: boolean) => setDrawerFor(open ? pathname : null), [pathname]);

  // The theme class lives on the admin root (set from the cookie on the server); keep it in step.
  useEffect(() => {
    document.querySelector(".admin-root")?.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawer, setDrawer]);

  const toggleSidebar = useCallback(() => {
    setCollapsed((value) => {
      remember("admin-sidebar", value ? "open" : "collapsed");
      return !value;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setDark((value) => {
      remember("admin-theme", value ? "light" : "dark");
      return !value;
    });
  }, []);

  const shared = { account, newInquiries, dark, onToggleTheme: toggleTheme, signOutAction };

  return (
    <CrumbProvider>
      <div className="flex min-h-screen">
        <aside
          className={cn(
            "sticky top-0 hidden h-screen flex-none border-r bg-card transition-[width] duration-200 ease-smooth lg:block",
            collapsed ? "w-16" : "w-52",
          )}
        >
          <Sidebar {...shared} collapsed={collapsed} showSiteLink={false} />
        </aside>

        {drawer && (
          <div className="lg:hidden">
            <div className="fixed inset-0 z-40 bg-black/50" onClick={() => setDrawer(false)} aria-hidden />
            <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-y-0 left-0 z-50 w-64 border-r bg-card shadow-elegant">
              <Sidebar {...shared} collapsed={false} showSiteLink onNavigate={() => setDrawer(false)} />
            </div>
            <Button
              variant="secondary"
              size="icon"
              autoFocus
              className="fixed left-[17rem] top-3 z-50 h-11 w-11"
              aria-label="Close menu"
              onClick={() => setDrawer(false)}
            >
              <X strokeWidth={1.5} />
            </Button>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            account={account}
            dark={dark}
            onToggleTheme={toggleTheme}
            signOutAction={signOutAction}
            onToggleSidebar={toggleSidebar}
            onOpenDrawer={() => setDrawer(true)}
          />
          <main className="flex-1 p-4 sm:p-8">
            <div className="mx-auto w-full max-w-[1280px]">{children}</div>
          </main>
        </div>
      </div>
    </CrumbProvider>
  );
}
