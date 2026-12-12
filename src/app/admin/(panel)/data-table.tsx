import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The admin's table, modelled on Cloudflare's dashboard tables: a bordered rounded block,
 * an optional summary strip on top, a tinted header row with hairline separators between
 * columns, dense rows with hairline dividers, and "—" for empty cells.
 */
export function DataTable({
  summary,
  footer,
  className,
  children,
}: {
  /** One line above the header, e.g. "Showing 50 of 120 inquiries". */
  summary?: ReactNode;
  /** Pagination or similar, below the rows. */
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("overflow-hidden rounded-lg border bg-background shadow-card", className)}>
      {summary && <div className="border-b px-4 py-2.5 text-[13px] text-muted-foreground">{summary}</div>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">{children}</table>
      </div>
      {footer && <div className="flex items-center justify-between gap-3 border-t px-4 py-2.5">{footer}</div>}
    </section>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead>
      <tr className="border-b bg-muted/70">{children}</tr>
    </thead>
  );
}

/** A column header. Pass `srOnly` for the trailing actions column. */
export function Th({ className, children, srOnly, ...props }: ComponentProps<"th"> & { srOnly?: boolean }) {
  return (
    <th
      scope="col"
      className={cn(
        "relative h-10 whitespace-nowrap px-4 text-xs font-medium text-muted-foreground",
        "before:absolute before:left-0 before:top-1/2 before:h-4 before:w-px before:-translate-y-1/2 before:bg-border first:before:hidden",
        className,
      )}
      {...props}
    >
      {srOnly ? <span className="sr-only">{children}</span> : children}
    </th>
  );
}

export function Tr({ className, ...props }: ComponentProps<"tr">) {
  return <tr className={cn("border-b last:border-b-0 hover:bg-muted/50", className)} {...props} />;
}

export function Td({ className, ...props }: ComponentProps<"td">) {
  return <td className={cn("px-4 py-2.5 align-middle", className)} {...props} />;
}

/** Placeholder for an empty cell. */
export function Dash() {
  return (
    <span className="text-muted-foreground" aria-label="None">
      —
    </span>
  );
}

/** The right-aligned row link ("Edit", "View"), like Cloudflare's. */
export const rowLinkClass =
  "rounded-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
