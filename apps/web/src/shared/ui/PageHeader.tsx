import type { ReactNode } from "react";

/** Header shared by the module and agent pages: kicker, title, data source and actions. */
export function PageHeader({ kicker, title, subtitle, source, actions }: {
  kicker: string;
  title: string;
  subtitle?: string;
  /** Where the data comes from, always visible (demo vs live). */
  source?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="text-xs font-bold uppercase tracking-wider text-secondary">{kicker}</div>
        <h1 className="mt-1 text-[28px] leading-tight">{title}</h1>
        {(subtitle || source) && (
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-base-content/70">
            {source && <span className="dui-badge dui-badge-sm dui-badge-ghost">{source}</span>}
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
