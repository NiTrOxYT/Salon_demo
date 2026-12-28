import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[var(--radius-chip)] px-2 py-0.5 text-[11px] font-medium whitespace-nowrap border",
  {
    variants: {
      variant: {
        neutral: "bg-soft-oat/65 text-muted-coffee border-border",
        caramel: "bg-[#F5EAE1] text-[#835035] border-[#E4C9B6]",
        sage: "bg-success-soft text-[#465339] border-[#CFD8C2]",
        warning: "bg-warning-soft text-[#7B521F] border-[#E8CFA6]",
        danger: "bg-danger-soft text-danger border-[#E7C0B8]",
        espresso: "bg-deep-espresso text-warm-white border-deep-espresso",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
