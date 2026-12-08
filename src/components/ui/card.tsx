import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-lg border border-line bg-panel", className)} {...props} />;
}

/** A titled panel used for page sections on detail pages. */
export function Section({
  title,
  description,
  id,
  children,
  className,
  aside,
}: {
  title: string;
  description?: React.ReactNode;
  id?: string;
  children: React.ReactNode;
  className?: string;
  aside?: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={cn("scroll-mt-24", className)}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
        <div>
          <h2 id={id ? `${id}-title` : undefined} className="text-xl font-semibold text-ink">
            {title}
          </h2>
          {description ? <p className="mt-1 max-w-3xl text-sm text-muted">{description}</p> : null}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Used wherever the workbook has no verified content for a field. */
export function AwaitingContent({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-md border border-dashed border-line px-4 py-3 text-sm text-muted">
      <span className="mr-2 font-mono text-[0.68rem] uppercase tracking-widest text-warn">Awaiting verified content</span>
      {children}
    </p>
  );
}
