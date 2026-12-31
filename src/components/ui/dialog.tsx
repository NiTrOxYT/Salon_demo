"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  className,
  children,
  onPointerDownOutside,
  onInteractOutside,
  onFocusOutside,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>) {
  const isUiSelectEvent = (event: { target: EventTarget | null }) =>
    Boolean((event.target as HTMLElement | null)?.closest?.("[data-ui-select-portal]"));

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-deep-espresso/32 backdrop-blur-[2px]" />
      <DialogPrimitive.Content
        onPointerDownOutside={(event) => {
          if (isUiSelectEvent(event)) event.preventDefault();
          onPointerDownOutside?.(event);
        }}
        onInteractOutside={(event) => {
          if (isUiSelectEvent(event)) event.preventDefault();
          onInteractOutside?.(event);
        }}
        onFocusOutside={(event) => {
          if (isUiSelectEvent(event)) event.preventDefault();
          onFocusOutside?.(event);
        }}
        className={cn(
          "fixed left-1/2 top-1/2 z-50 w-[min(94vw,34rem)] max-h-[90dvh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-outer)] border border-border bg-warm-white p-5 sm:p-6 shadow-[var(--shadow-elevated)] focus:outline-none",
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          aria-label="Close dialog"
          className="absolute right-4 top-4 rounded-[8px] p-1.5 text-muted-coffee hover:bg-soft-oat hover:text-deep-espresso transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("mb-5 flex flex-col gap-1 pr-8", className)} {...props} />
  );
}

export function DialogTitle({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn(
        "font-serif text-[26px] font-semibold text-deep-espresso leading-[1.12] tracking-[-0.02em]",
        className,
      )}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      className={cn("text-xs text-muted-coffee leading-relaxed", className)}
      {...props}
    />
  );
}
