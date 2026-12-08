import * as React from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-10 w-full rounded-md border border-line bg-bg px-3 text-sm text-ink placeholder:text-muted/70 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
        className,
      )}
      {...props}
    />
  );
}

export function SearchInput({ label, className, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{label}</span>
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <Input type="search" className="pl-9" {...props} />
    </label>
  );
}

export function Select({
  label,
  className,
  children,
  hideLabel,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; hideLabel?: boolean }) {
  return (
    <label className={cn("flex flex-col gap-1 text-xs text-muted", className)}>
      <span className={hideLabel ? "sr-only" : "font-mono uppercase tracking-widest"}>{label}</span>
      <select
        className="h-10 rounded-md border border-line bg-bg px-2 text-sm text-ink focus-visible:border-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
        {...props}
      >
        {children}
      </select>
    </label>
  );
}
