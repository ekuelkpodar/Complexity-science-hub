import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "./breadcrumbs";

export function PageShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <div className={`mx-auto w-full px-4 py-8 sm:px-6 lg:py-10 ${wide ? "max-w-[1500px]" : "max-w-7xl"}`}>{children}</div>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  crumbs,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  crumbs: Crumb[];
  children?: ReactNode;
}) {
  return (
    <header className="mb-8">
      <Breadcrumbs items={crumbs} />
      {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
      <h1 className="text-3xl font-semibold text-ink sm:text-4xl">{title}</h1>
      {description ? <div className="mt-3 max-w-3xl text-[0.95rem] leading-relaxed text-muted">{description}</div> : null}
      {children}
    </header>
  );
}
