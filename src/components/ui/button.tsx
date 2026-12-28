import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.985] cursor-pointer disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "bg-caramel text-warm-white hover:bg-primary-hover",
        espresso:
          "bg-deep-espresso text-warm-white hover:bg-[#463A32]",
        secondary:
          "bg-soft-oat text-deep-espresso hover:bg-[#E4D8C5] border border-border",
        outline:
          "border border-border-strong bg-warm-white text-deep-espresso hover:bg-soft-oat/60 hover:border-caramel/45",
        ghost:
          "text-muted-coffee hover:bg-soft-oat/80 hover:text-deep-espresso",
        danger:
          "bg-danger text-warm-white hover:bg-[#89362A]",
      },
      size: {
        sm: "h-8 px-3 text-xs rounded-[8px]",
        md: "h-10 px-4 text-sm",
        lg: "h-11 px-5 text-sm min-h-[44px]",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
