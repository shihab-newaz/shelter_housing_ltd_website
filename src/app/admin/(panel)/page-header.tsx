import type { ReactNode } from "react";

/** Title block shared by the admin pages: Manrope title, one muted line, actions on the right. */
export function PageHeader({
  title,
  badge,
  description,
  actions,
}: {
  title: ReactNode;
  /** A status pill, shown beside the title. */
  badge?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight">{title}</h1>
          {badge}
        </div>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
