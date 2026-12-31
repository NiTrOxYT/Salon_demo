import type { AppointmentStatus } from "@/types/database.types";

export type AppointmentPipelineStage =
  | "booked"
  | "upcoming"
  | "ongoing"
  | "completed"
  | "dropped";

export const WALK_IN_SENTINEL = "__walk_in__";

export function getPipelineStage(
  status: AppointmentStatus,
): AppointmentPipelineStage {
  if (status === "booked") return "booked";
  if (status === "confirmed") return "upcoming";
  if (status === "checked_in" || status === "in_service") return "ongoing";
  if (status === "completed") return "completed";
  return "dropped";
}

export function isWalkInCustomerName(name: string | null | undefined): boolean {
  if (!name) return false;
  return /walk[\s-]*in/i.test(name.trim());
}

export function resolveBookingSourceForCustomer(input: {
  customerId: string;
  customerName?: string | null;
  selectedSource: string;
}): string {
  if (
    input.customerId === WALK_IN_SENTINEL ||
    isWalkInCustomerName(input.customerName)
  ) {
    return "walk_in";
  }
  return input.selectedSource || "staff";
}
