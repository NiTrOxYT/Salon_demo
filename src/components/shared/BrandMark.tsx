import { APP_CONFIG } from "@/config/app.config";
import { cn } from "@/lib/utils/cn";

interface BrandMarkProps {
  compact?: boolean;
  tone?: "dark" | "light";
  className?: string;
}

export function BrandMark({
  compact = false,
  tone = "dark",
  className,
}: BrandMarkProps) {
  const isLight = tone === "light";

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] font-display text-[15px] font-extrabold",
          isLight
            ? "bg-[var(--color-signal-terracotta)] text-warm-white"
            : "bg-deep-espresso text-warm-white",
        )}
      >
        A
      </span>
      {!compact ? (
        <div className="leading-none">
          <p
            className={cn(
              "font-display text-[16px] font-bold tracking-[-0.025em]",
              isLight ? "text-warm-white" : "text-deep-espresso",
            )}
          >
            {APP_CONFIG.companyName}
          </p>
          <p
            className={cn(
              "mt-0.5 text-[11px] font-medium",
              isLight ? "text-soft-oat/60" : "text-muted-coffee",
            )}
          >
            SalonOS
          </p>
        </div>
      ) : null}
    </div>
  );
}
