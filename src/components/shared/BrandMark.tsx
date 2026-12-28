import { APP_CONFIG } from "@/config/app.config";
import { cn } from "@/lib/utils/cn";

interface BrandMarkProps {
  compact?: boolean;
  className?: string;
}

export function BrandMark({ compact = false, className }: BrandMarkProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-deep-espresso text-warm-white font-serif text-[17px] font-semibold"
      >
        A
      </span>
      {!compact ? (
        <div className="leading-none">
          <p className="font-serif text-[19px] font-semibold tracking-[-0.01em] text-deep-espresso">
            {APP_CONFIG.companyName}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-muted-coffee">
            SalonOS
          </p>
        </div>
      ) : null}
    </div>
  );
}
