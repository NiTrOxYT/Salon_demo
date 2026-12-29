export interface BookableService {
  id: string;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  category_name: string | null;
}

export interface ServiceCategoryGroup {
  category: string;
  services: BookableService[];
}

export function getServiceCategoryLabel(service: BookableService): string {
  const raw = service.category_name?.trim();
  return raw && raw.length > 0 ? raw : "Other";
}

/**
 * Returns unique categories preserving database sort order,
 * with counts for dropdown labels (e.g. "Hair (12)").
 */
export function getCategoryOptions(
  services: BookableService[],
): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const service of services) {
    const label = getServiceCategoryLabel(service);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
}

/**
 * Filters by category and search query, then groups results by category
 * while keeping the original catalog order intact.
 */
export function filterAndGroupServices(
  services: BookableService[],
  selectedCategory: string,
  searchQuery: string,
): ServiceCategoryGroup[] {
  const q = searchQuery.trim().toLowerCase();
  const groups = new Map<string, BookableService[]>();

  for (const service of services) {
    const category = getServiceCategoryLabel(service);
    if (selectedCategory !== "all" && category !== selectedCategory) continue;

    if (q) {
      const haystack = `${service.name} ${category} ${service.description ?? ""}`.toLowerCase();
      if (!haystack.includes(q)) continue;
    }

    const bucket = groups.get(category);
    if (bucket) {
      bucket.push(service);
    } else {
      groups.set(category, [service]);
    }
  }

  return Array.from(groups.entries()).map(([category, items]) => ({
    category,
    services: items,
  }));
}
