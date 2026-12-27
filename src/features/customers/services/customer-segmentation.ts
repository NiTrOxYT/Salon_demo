import type { CustomerSegment } from "../types/customer.types";

/**
 * Classifies a customer for CRM filtering:
 * - frequent: 3+ completed visits
 * - inactive: had at least 1 visit, last visit > 60 days ago
 * - new: 0 visits or joined within last 30 days with <= 1 visit
 * - regular: otherwise
 */
export function classifyCustomerSegment(
  visitCount: number,
  lastVisitIso: string | null,
  createdAtIso: string,
  nowMs: number = Date.now(),
): CustomerSegment {
  const dayMs = 86_400_000;
  if (visitCount >= 3) {
    if (lastVisitIso && nowMs - new Date(lastVisitIso).getTime() > 60 * dayMs) {
      return "inactive";
    }
    return "frequent";
  }
  if (lastVisitIso && nowMs - new Date(lastVisitIso).getTime() > 60 * dayMs) {
    return "inactive";
  }
  if (visitCount === 0 || (visitCount <= 1 && nowMs - new Date(createdAtIso).getTime() <= 30 * dayMs)) {
    return "new";
  }
  return "regular";
}

export function parseTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10),
    ),
  );
}
