import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[0.68rem] leading-4 tracking-wide", {
  variants: {
    variant: {
      default: "border-line text-muted",
      accent: "border-accent/40 text-accent",
      teal: "border-accent-2/40 text-accent-2",
      warn: "border-warn/50 text-warn",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
