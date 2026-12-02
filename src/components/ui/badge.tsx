import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset transition-colors",
  {
    variants: {
      variant: {
        default: "bg-ink-100 text-ink-800 ring-ink-200",
        electric: "bg-electric-50 text-electric-700 ring-electric-200",
        volt: "bg-volt-50 text-volt-800 ring-volt-200",
        warning: "bg-amber-50 text-amber-800 ring-amber-200",
        danger: "bg-red-50 text-red-700 ring-red-200",
        outline: "bg-transparent text-ink-600 ring-ink-200",
        solid: "bg-ink-950 text-white ring-ink-950",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
