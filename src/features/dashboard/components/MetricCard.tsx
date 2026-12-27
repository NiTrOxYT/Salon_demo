import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

interface MetricCardProps {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: "default" | "caramel" | "sage" | "warning" | "danger";
}

const toneClasses: Record<NonNullable<MetricCardProps["tone"]>, string> = {
  default: "bg-soft-oat text-deep-espresso",
  caramel: "bg-[#F5E9E0] text-caramel",
  sage: "bg-success-soft text-[#536044]",
  warning: "bg-warning-soft text-[#8A5D24]",
  danger: "bg-danger-soft text-danger",
};

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: MetricCardProps) {
  return (
    <Card className="p-4 transition-colors hover:border-border-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-coffee">
            {label}
          </p>
          <p className="mt-1.5 font-serif text-2xl sm:text-[26px] font-semibold leading-none text-deep-espresso tabular-nums">
            {value}
          </p>
          {hint ? (
            <p className="mt-2 text-[11px] text-muted-coffee leading-snug">
              {hint}
            </p>
          ) : null}
        </div>
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
            toneClasses[tone],
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
    </Card>
  );
}
