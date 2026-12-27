import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap border",
  {
    variants: {
      variant: {
        neutral: "bg-soft-oat/70 text-muted-coffee border-border",
        caramel: "bg-[#F5E9E0] text-caramel border-[#E4C9B6]",
        sage: "bg-success-soft text-[#536044] border-[#CFD8C2]",
        warning: "bg-warning-soft text-[#8A5D24] border-[#EAD4B0]",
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
