import * as React from "react";
import { cn } from "@/lib/utils/cn";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = "text", ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex min-h-[42px] w-full rounded-[var(--radius-control)] border border-border-strong bg-warm-white px-3.5 py-2 text-[max(1rem,0.875rem)] sm:text-sm text-deep-espresso placeholder:text-muted-coffee/65 transition-[border-color,background-color] duration-150 focus:border-caramel focus:outline-none disabled:cursor-not-allowed disabled:opacity-55",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[88px] w-full rounded-[var(--radius-control)] border border-border-strong bg-warm-white px-3.5 py-2.5 text-sm text-deep-espresso placeholder:text-muted-coffee/65 transition-[border-color,background-color] duration-150 focus:border-caramel focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 resize-y",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex min-h-[42px] w-full rounded-[var(--radius-control)] border border-border-strong bg-warm-white px-3 py-2 text-sm text-deep-espresso transition-[border-color,background-color] duration-150 focus:border-caramel focus:outline-none disabled:cursor-not-allowed disabled:opacity-55",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "block text-xs font-medium text-deep-espresso mb-1.5",
        className,
      )}
      {...props}
    />
  );
}
