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
  default: "bg-soft-oat/80 text-deep-espresso",
  caramel: "bg-[#F5EAE1] text-[#835035]",
  sage: "bg-success-soft text-[#465339]",
  warning: "bg-warning-soft text-[#7B521F]",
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
    <Card className="p-4 transition-colors duration-150 hover:border-border-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-coffee">{label}</p>
          <p className="mt-1.5 font-serif text-[28px] font-medium leading-none tracking-[-0.02em] text-deep-espresso tabular-nums">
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
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]",
            toneClasses[tone],
          )}
        >
          <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
        </span>
      </div>
    </Card>
  );
}
