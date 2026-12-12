"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LogOut, Moon, Sun, UserRound } from "lucide-react";
import type { AdminRole } from "@/server/db/schema";
import { cn } from "@/lib/utils";
import { initialsOf, type AccountInfo } from "./account";

const roleLabel = (role: AdminRole) => (role === "owner" ? "Owner" : "Admin");

export function RoleTag({ role }: { role: AdminRole }) {
  return (
    <span className="rounded bg-gold px-2 text-xs font-semibold text-gold-foreground">{roleLabel(role)}</span>
  );
}

/**
 * The account popover, opened from the sidebar's user card or the header avatar.
 * `placement` says which way it opens so it never leaves the screen.
 */
export function AccountMenu({
  account,
  dark,
  onToggleTheme,
  signOutAction,
  variant,
  compact = false,
}: {
  account: AccountInfo;
  dark: boolean;
  onToggleTheme(): void;
  signOutAction: () => Promise<void>;
  variant: "card" | "avatar";
  /** Sidebar rail: show only the avatar. */
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const label = `Account menu: ${account.name ?? account.email}, ${roleLabel(account.role)}`;
  const itemClass =
    "flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none";

  return (
    <div ref={root} className="relative">
      {variant === "card" ? (
        <button
          type="button"
          aria-label={label}
          aria-expanded={open}
          aria-haspopup="true"
          onClick={() => setOpen((value) => !value)}
          className={cn(
            "flex w-full items-center gap-2 rounded-md border-t pt-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            compact && "justify-center",
          )}
        >
          <Avatar account={account} />
          {!compact && (
            <span className="flex min-w-0 flex-1 flex-col leading-snug">
              <span className="flex items-center gap-1 font-semibold">
                <span className="truncate">{account.name ?? account.email}</span>
                <RoleTag role={account.role} />
              </span>
              <span className="truncate text-xs text-muted-foreground">{account.email}</span>
            </span>
          )}
        </button>
      ) : (
        <button
          type="button"
          aria-label={label}
          aria-expanded={open}
          aria-haspopup="true"
          onClick={() => setOpen((value) => !value)}
          className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Avatar account={account} />
        </button>
      )}

      {open && (
        <div
          className={cn(
            "absolute z-50 w-64 rounded-lg border bg-popover p-1 text-popover-foreground shadow-elegant",
            variant === "card" ? "bottom-full left-0 mb-2" : "right-0 top-full mt-2",
          )}
        >
          <div className="border-b px-3 py-2">
            <div className="truncate font-semibold">{account.name ?? account.email}</div>
            <div className="truncate text-xs text-muted-foreground">{account.email}</div>
          </div>
          <Link href="/admin/account" className={itemClass} onClick={() => setOpen(false)}>
            <UserRound className="size-4" aria-hidden /> Account and password
          </Link>
          <button type="button" className={itemClass} onClick={onToggleTheme}>
            {dark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
            {dark ? "Light theme" : "Dark theme"}
          </button>
          <form action={signOutAction}>
            <button type="submit" className={itemClass}>
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function Avatar({ account }: { account: AccountInfo }) {
  return (
    <span
      aria-hidden
      className="flex size-9 flex-none items-center justify-center rounded-full bg-accent text-[13px] font-semibold text-accent-foreground"
    >
      {initialsOf(account)}
    </span>
  );
}
