import { Badge } from "@/components/ui/badge";
import type { AppointmentStatus } from "@/types/database.types";

const STATUS_META: Record<
  AppointmentStatus,
  { label: string; variant: "neutral" | "caramel" | "sage" | "warning" | "danger" | "espresso" }
> = {
  booked: { label: "Booked", variant: "neutral" },
  confirmed: { label: "Confirmed", variant: "caramel" },
  checked_in: { label: "Checked In", variant: "warning" },
  in_service: { label: "In Service", variant: "espresso" },
  completed: { label: "Completed", variant: "sage" },
  cancelled: { label: "Cancelled", variant: "danger" },
  no_show: { label: "No Show", variant: "danger" },
};

export function AppointmentStatusBadge({
  status,
}: {
  status: AppointmentStatus;
}) {
  const meta = STATUS_META[status] ?? STATUS_META.booked;
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}
