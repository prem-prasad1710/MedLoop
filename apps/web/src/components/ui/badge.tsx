import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/format";

const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium leading-5",
  {
    variants: {
      tone: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-foreground",
        accent: "bg-accent text-accent-foreground",
        success: "bg-success-soft text-accent-foreground",
        warning: "bg-warning-soft text-warning-foreground",
        danger: "bg-destructive-soft text-destructive",
        muted: "bg-secondary text-muted-foreground",
        outline: "border border-border text-muted-foreground",
      } satisfies Record<Tone, string>,
    },
    defaultVariants: { tone: "secondary" },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
