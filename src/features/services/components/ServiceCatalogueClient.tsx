"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  FolderPlus,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  addServiceVariantAction,
  createServiceCategoryAction,
  deleteServiceCategoryAction,
  reorderServiceCategoriesAction,
  saveServiceAction,
  toggleServiceStatusAction,
  updateServiceCategoryAction,
} from "../actions/service.actions";
import type { ServiceCategory, ServiceWithRelations } from "../types/service.types";
import { formatCurrency, formatDuration } from "@/lib/formatting/currency";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/EmptyState";
import type { ActionResult } from "@/types/common.types";

const initialResult: ActionResult = { success: false };

interface ServiceCatalogueClientProps {
  services: ServiceWithRelations[];
  categories: ServiceCategory[];
  currencyCode: string;
  canManage: boolean;
}

export function ServiceCatalogueClient({
  services,
  categories,
  currencyCode,
  canManage,
}: ServiceCatalogueClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [editingService, setEditingService] = useState<ServiceWithRelations | null>(null);
  const [serviceDialogOpen, setServiceDialogOpen] = useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ServiceCategory | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<ServiceCategory | null>(null);
  const [deletingCatBusy, setDeletingCatBusy] = useState(false);
  const [deleteCatError, setDeleteCatError] = useState<string | null>(null);
  const [variantTarget, setVariantTarget] = useState<ServiceWithRelations | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [dragOrderIds, setDragOrderIds] = useState<string[] | null>(null);
  const [draggingCatId, setDraggingCatId] = useState<string | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const dragStartOrderRef = useRef<string[]>([]);
  const latestOrderRef = useRef<string[]>([]);

  const orderedCategories = useMemo(() => {
    if (!dragOrderIds) return categories;
    const byId = new Map(categories.map((c) => [c.id, c]));
    const ordered: ServiceCategory[] = [];
    for (const id of dragOrderIds) {
      const cat = byId.get(id);
      if (cat) {
        ordered.push(cat);
        byId.delete(id);
      }
    }
    for (const remaining of byId.values()) ordered.push(remaining);
    return ordered;
  }, [categories, dragOrderIds]);

  function moveCategory(fromId: string, toId: string) {
    if (fromId === toId) return;
    const base = latestOrderRef.current.length
      ? latestOrderRef.current
      : orderedCategories.map((c) => c.id);
    const fromIdx = base.indexOf(fromId);
    const toIdx = base.indexOf(toId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const next = [...base];
    const [moved] = next.splice(fromIdx, 1);
    if (!moved) return;
    next.splice(toIdx, 0, moved);
    latestOrderRef.current = next;
    setDragOrderIds(next);
  }

  async function persistOrder(prevIds: string[]) {
    const nextIds = latestOrderRef.current;
    const changed = nextIds.some((id, i) => id !== prevIds[i]);
    if (!changed) {
      setDragOrderIds(null);
      return;
    }

    setStatusError(null);
    setSavingOrder(true);
    try {
      const res = await reorderServiceCategoriesAction(nextIds);
      if (!res.success) {
        setDragOrderIds(null);
        latestOrderRef.current = prevIds;
        setStatusError(res.error ?? "Could not save category order.");
      } else {
        setDragOrderIds(nextIds);
      }
    } finally {
      setSavingOrder(false);
    }
  }

  function startCategoryDrag(catId: string, e: React.PointerEvent<HTMLButtonElement>) {
    if (!canManage || orderedCategories.length < 2) return;
    e.preventDefault();
    e.stopPropagation();
    const startIds = orderedCategories.map((c) => c.id);
    dragStartOrderRef.current = startIds;
    latestOrderRef.current = startIds;
    setDraggingCatId(catId);

    const onMove = (ev: PointerEvent) => {
      const target = document
        .elementFromPoint(ev.clientX, ev.clientY)
        ?.closest<HTMLElement>("[data-category-pill-id]");
      const overId = target?.dataset.categoryPillId;
      if (overId && overId !== catId) {
        moveCategory(catId, overId);
      }
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDraggingCatId(null);
      void persistOrder(dragStartOrderRef.current);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  async function handleCategoryKeyMove(
    catId: string,
    delta: -1 | 1,
  ) {
    const prevIds = orderedCategories.map((c) => c.id);
    latestOrderRef.current = prevIds;
    const idx = prevIds.indexOf(catId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= prevIds.length) return;
    const targetId = prevIds[nextIdx];
    if (!targetId) return;
    moveCategory(catId, targetId);
    await persistOrder(prevIds);
  }

  const [saveState, saveAction, isSaving] = useActionState(
    async (prev: ActionResult, formData: FormData) => {
      const result = await saveServiceAction(prev, formData);
      if (result.success) {
        setServiceDialogOpen(false);
        setEditingService(null);
      }
      return result;
    },
    initialResult,
  );
  const [catState, catAction, isSavingCat] = useActionState(
    async (prev: ActionResult, formData: FormData) => {
      const id = String(formData.get("id") ?? "").trim();
      const result = id
        ? await updateServiceCategoryAction(prev, formData)
        : await createServiceCategoryAction(prev, formData);
      if (result.success) {
        setCategoryDialogOpen(false);
        setEditingCategory(null);
      }
      return result;
    },
    initialResult,
  );

  async function handleConfirmDeleteCategory() {
    if (!deletingCategory) return;
    setDeleteCatError(null);
    setDeletingCatBusy(true);
    try {
      const res = await deleteServiceCategoryAction(deletingCategory.id);
      if (!res.success) {
        setDeleteCatError(res.error ?? "Could not delete category.");
        return;
      }
      if (selectedCategory === deletingCategory.id) {
        setSelectedCategory("all");
      }
      setDeletingCategory(null);
    } finally {
      setDeletingCatBusy(false);
    }
  }
  const [variantState, variantAction, isSavingVariant] = useActionState(
    async (prev: ActionResult, formData: FormData) => {
      const result = await addServiceVariantAction(prev, formData);
      if (result.success) {
        setVariantTarget(null);
      }
      return result;
    },
    initialResult,
  );

  const filteredServices = services.filter((service) => {
    const matchesCategory =
      selectedCategory === "all" || service.category_id === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      q.length === 0 ||
      service.name.toLowerCase().includes(q) ||
      (service.category_name?.toLowerCase().includes(q) ?? false) ||
      (service.description?.toLowerCase().includes(q) ?? false);
    return matchesCategory && matchesSearch;
  });

  async function handleToggleActive(service: ServiceWithRelations) {
    setStatusError(null);
    const result = await toggleServiceStatusAction(service.id, !service.is_active);
    if (!result.success) {
      setStatusError(result.error ?? "Failed to update service status.");
    }
  }

  function openCreateDialog() {
    setEditingService(null);
    setServiceDialogOpen(true);
  }

  function openEditDialog(service: ServiceWithRelations) {
    setEditingService(service);
    setServiceDialogOpen(true);
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <search className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-coffee"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search services"
              placeholder="Search services or categories…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 min-h-[40px]"
            />
          </div>
          <Select
            aria-label="Filter by category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-44 min-h-[40px]"
          >
            <option value="all">All categories</option>
            {orderedCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </search>

        {canManage ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                setEditingCategory(null);
                setCategoryDialogOpen(true);
              }}
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              New Category
            </Button>
            <Button type="button" size="md" onClick={openCreateDialog}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Service
            </Button>
          </div>
        ) : null}
      </div>

      {statusError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#E7C0B8] bg-danger-soft px-4 py-2.5 text-xs text-danger"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusError}</span>
        </div>
      ) : null}

      {/* Categories Strip — drag grip to reorder view order across the site */}
      {orderedCategories.length > 0 ? (
        <div className="space-y-1.5">
          {canManage && orderedCategories.length > 1 ? (
            <div className="flex items-center justify-between gap-2 text-[11.5px] text-muted-coffee">
              <span>Drag the handle to reorder categories across menus and booking.</span>
              {savingOrder ? (
                <span className="inline-flex items-center gap-1 text-[var(--color-obsidian-espresso)]">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  Saving order…
                </span>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            {orderedCategories.map((cat) => {
              const count = services.filter((s) => s.category_id === cat.id).length;
              const isActive = selectedCategory === cat.id;
              const isDragging = draggingCatId === cat.id;
              return (
                <div
                  key={cat.id}
                  data-category-pill-id={cat.id}
                  className={`inline-flex items-center gap-1 rounded-full border pl-2 pr-1.5 py-1 text-[12px] transition-[border-color,background-color,opacity] duration-150 ${
                    isDragging
                      ? "border-[var(--color-signal-terracotta)] opacity-75 ring-2 ring-[var(--color-signal-terracotta)]/25"
                      : isActive
                        ? "border-[var(--color-obsidian-espresso)] bg-[var(--color-obsidian-espresso)] text-warm-white"
                        : "border-[var(--color-obsidian-espresso)]/14 bg-warm-white text-[var(--color-obsidian-espresso)]"
                  }`}
                >
                  {canManage && orderedCategories.length > 1 ? (
                    <button
                      type="button"
                      onPointerDown={(e) => startCategoryDrag(cat.id, e)}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowLeft") {
                          e.preventDefault();
                          void handleCategoryKeyMove(cat.id, -1);
                        } else if (e.key === "ArrowRight") {
                          e.preventDefault();
                          void handleCategoryKeyMove(cat.id, 1);
                        }
                      }}
                      aria-label={`Reorder category ${cat.name}. Drag or press Left/Right arrows.`}
                      title="Drag to reorder"
                      className={`inline-flex h-6 w-5 items-center justify-center rounded-full touch-none cursor-grab active:cursor-grabbing ${
                        isActive
                          ? "text-soft-oat/65 hover:text-warm-white"
                          : "text-muted-coffee/70 hover:text-[var(--color-obsidian-espresso)]"
                      }`}
                    >
                      <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCategory((curr) => (curr === cat.id ? "all" : cat.id))
                    }
                    className={`inline-flex items-center gap-1.5 font-medium cursor-pointer ${
                      canManage && orderedCategories.length > 1 ? "" : "pl-1"
                    }`}
                  >
                    <span>{cat.name}</span>
                    <span
                      className={`tabular-nums text-[11px] ${
                        isActive ? "text-soft-oat/70" : "text-muted-coffee"
                      }`}
                    >
                      ({count})
                    </span>
                  </button>
                  {canManage ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategory(cat);
                          setCategoryDialogOpen(true);
                        }}
                        aria-label={`Edit category ${cat.name}`}
                        title="Edit category"
                        className={`ml-1 inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors cursor-pointer ${
                          isActive
                            ? "text-soft-oat/75 hover:bg-warm-white/15 hover:text-warm-white"
                            : "text-muted-coffee hover:bg-[var(--color-alabaster)] hover:text-[var(--color-obsidian-espresso)]"
                        }`}
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteCatError(null);
                          setDeletingCategory(cat);
                        }}
                        aria-label={`Delete category ${cat.name}`}
                        title="Delete category"
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors cursor-pointer ${
                          isActive
                            ? "text-[#F6B4A8] hover:bg-warm-white/15"
                            : "text-muted-coffee hover:bg-danger-soft hover:text-danger"
                        }`}
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Responsive Table */}
      <Card className="overflow-hidden">
        {filteredServices.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Sparkles}
              title={
                services.length === 0
                  ? "No services added yet"
                  : "No matching services"
              }
              description={
                services.length === 0
                  ? "Add your salon's treatments, durations, buffer times, and pricing so they're ready for booking and billing."
                  : "Try adjusting your search query or category filter."
              }
              action={
                canManage && services.length === 0 ? (
                  <Button type="button" onClick={openCreateDialog}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add First Service
                  </Button>
                ) : null
              }
            />
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Service catalogue table"
            className="responsive-table-wrapper"
          >
            <table className="responsive-table text-sm">
              <thead className="bg-soft-oat/60 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-coffee">
                <tr>
                  <th scope="col" className="px-5 py-3 border-b border-border">
                    Service
                  </th>
                  <th scope="col" className="px-4 py-3 border-b border-border">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3 border-b border-border">
                    Duration
                  </th>
                  <th scope="col" className="px-4 py-3 border-b border-border">
                    Price
                  </th>
                  <th scope="col" className="px-4 py-3 border-b border-border">
                    Status
                  </th>
                  {canManage ? (
                    <th
                      scope="col"
                      className="px-5 py-3 border-b border-border text-right"
                    >
                      Actions
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredServices.map((service) => (
                  <tr
                    key={service.id}
                    className="hover:bg-ivory/60 transition-colors"
                  >
                    <th
                      scope="row"
                      className="px-5 py-3.5 text-left font-medium text-deep-espresso"
                    >
                      <div>
                        <p className="font-semibold">{service.name}</p>
                        {service.variants.length > 0 ? (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {service.variants.map((variant) => (
                              <Badge key={variant.id} variant="neutral">
                                {variant.name} ·{" "}
                                {formatCurrency(variant.price, currencyCode)}
                              </Badge>
                            ))}
                          </div>
                        ) : service.description ? (
                          <p className="mt-0.5 line-clamp-1 text-xs font-normal text-muted-coffee">
                            {service.description}
                          </p>
                        ) : null}
                      </div>
                    </th>
                    <td data-label="Category" className="px-4 py-3.5">
                      <Badge variant="caramel">
                        {service.category_name ?? "Uncategorized"}
                      </Badge>
                    </td>
                    <td
                      data-label="Duration"
                      className="px-4 py-3.5 text-muted-coffee tabular-nums"
                    >
                      <span>{formatDuration(service.duration_minutes)}</span>
                      {service.buffer_minutes > 0 ? (
                        <span className="block text-[11px] text-muted-coffee/80">
                          +{service.buffer_minutes}m buffer
                        </span>
                      ) : null}
                    </td>
                    <td
                      data-label="Price"
                      className="px-4 py-3.5 font-semibold text-deep-espresso tabular-nums"
                    >
                      {formatCurrency(service.price, currencyCode)}
                    </td>
                    <td data-label="Status" className="px-4 py-3.5">
                      {service.is_active ? (
                        <Badge variant="sage">Active</Badge>
                      ) : (
                        <Badge variant="neutral">Inactive</Badge>
                      )}
                    </td>
                    {canManage ? (
                      <td
                        data-label="Actions"
                        className="px-5 py-3.5 text-right whitespace-nowrap"
                      >
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setVariantTarget(service)}
                          >
                            + Variant
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(service)}
                            aria-label={`Edit ${service.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleActive(service)}
                          >
                            {service.is_active ? "Pause" : "Activate"}
                          </Button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create / Edit Service Dialog */}
      <Dialog open={serviceDialogOpen} onOpenChange={setServiceDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingService ? "Edit service" : "Add new service"}
            </DialogTitle>
            <DialogDescription>
              Changes apply immediately to your salon catalogue and future
              bookings.
            </DialogDescription>
          </DialogHeader>

          <form
            key={editingService?.id ?? "new"}
            action={saveAction}
            className="space-y-4"
          >
            {editingService ? (
              <input type="hidden" name="id" value={editingService.id} />
            ) : null}

            {saveState.error ? (
              <div
                role="alert"
                className="rounded-lg border border-[#E7C0B8] bg-danger-soft px-3 py-2 text-xs text-danger"
              >
                {saveState.error}
              </div>
            ) : null}

            <div>
              <Label htmlFor="svc-name">
                Service name <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="svc-name"
                name="name"
                defaultValue={editingService?.name ?? ""}
                placeholder="Signature Haircut & Blowdry"
                required
              />
            </div>

            <div>
              <Label htmlFor="svc-category">Category</Label>
              <Select
                id="svc-category"
                name="category_id"
                defaultValue={editingService?.category_id ?? ""}
              >
                <option value="">Uncategorized</option>
                {orderedCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="svc-price">
                  Price ({currencyCode}) <span aria-hidden="true">*</span>
                </Label>
                <Input
                  id="svc-price"
                  name="price"
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={editingService?.price ?? ""}
                  required
                />
              </div>
              <div>
                <Label htmlFor="svc-duration">
                  Duration (min) <span aria-hidden="true">*</span>
                </Label>
                <Input
                  id="svc-duration"
                  name="duration_minutes"
                  type="number"
                  min="5"
                  max="600"
                  defaultValue={editingService?.duration_minutes ?? 60}
                  required
                />
              </div>
              <div>
                <Label htmlFor="svc-buffer">Buffer (min)</Label>
                <Input
                  id="svc-buffer"
                  name="buffer_minutes"
                  type="number"
                  min="0"
                  max="120"
                  defaultValue={editingService?.buffer_minutes ?? 10}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="svc-commission">
                Commission override (%) — optional
              </Label>
              <Input
                id="svc-commission"
                name="commission_pct_override"
                type="number"
                step="0.5"
                min="0"
                max="100"
                placeholder="Uses employee default if blank"
                defaultValue={editingService?.commission_pct_override ?? ""}
              />
            </div>

            <div>
              <Label htmlFor="svc-desc">Description</Label>
              <Textarea
                id="svc-desc"
                name="description"
                defaultValue={editingService?.description ?? ""}
                placeholder="Brief client-facing summary of what's included."
              />
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-deep-espresso cursor-pointer">
                <input
                  type="checkbox"
                  name="is_bookable_online"
                  defaultChecked={editingService?.is_bookable_online ?? true}
                  className="h-4 w-4 accent-caramel"
                />
                Available for online booking
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-deep-espresso cursor-pointer">
                <input
                  type="checkbox"
                  name="is_active"
                  defaultChecked={editingService?.is_active ?? true}
                  className="h-4 w-4 accent-caramel"
                />
                Active in catalogue
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => setServiceDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Saving…
                  </>
                ) : editingService ? (
                  "Save Changes"
                ) : (
                  "Create Service"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Category Dialog */}
      <Dialog
        open={categoryDialogOpen}
        onOpenChange={(open) => {
          setCategoryDialogOpen(open);
          if (!open) setEditingCategory(null);
        }}
      >
        <DialogContent className="w-[min(94vw,26rem)]">
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? "Edit category" : "New category"}
            </DialogTitle>
            <DialogDescription>
              {editingCategory
                ? "Rename or update the note for this service category."
                : "Group services into clear sections like Hair, Facial, or Spa."}
            </DialogDescription>
          </DialogHeader>
          <form
            key={editingCategory?.id ?? "new-cat"}
            action={catAction}
            className="space-y-4"
          >
            {editingCategory ? (
              <input type="hidden" name="id" value={editingCategory.id} />
            ) : null}
            {catState.error ? (
              <div
                role="alert"
                className="rounded-lg border border-[#E7C0B8] bg-danger-soft px-3 py-2 text-xs text-danger"
              >
                {catState.error}
              </div>
            ) : null}
            <div>
              <Label htmlFor="cat-name">
                Category name <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="cat-name"
                name="name"
                defaultValue={editingCategory?.name ?? ""}
                placeholder="e.g. Hair Colour"
                required
              />
            </div>
            <div>
              <Label htmlFor="cat-desc">Description</Label>
              <Textarea
                id="cat-desc"
                name="description"
                defaultValue={editingCategory?.description ?? ""}
                placeholder="Optional note for staff and guests."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCategoryDialogOpen(false);
                  setEditingCategory(null);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSavingCat}>
                {isSavingCat
                  ? editingCategory
                    ? "Saving…"
                    : "Creating…"
                  : editingCategory
                    ? "Save Changes"
                    : "Create Category"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Category Confirmation Dialog */}
      <Dialog
        open={Boolean(deletingCategory)}
        onOpenChange={(open) => {
          if (!open && !deletingCatBusy) {
            setDeletingCategory(null);
            setDeleteCatError(null);
          }
        }}
      >
        <DialogContent className="w-[min(94vw,26rem)]">
          <DialogHeader>
            <DialogTitle>Delete category “{deletingCategory?.name}”?</DialogTitle>
            <DialogDescription>
              Services in this category will remain intact and move to
              Uncategorized.
            </DialogDescription>
          </DialogHeader>
          {deleteCatError ? (
            <p
              role="alert"
              className="rounded-lg border border-[#E7C0B8] bg-danger-soft px-3 py-2 text-xs text-danger"
            >
              {deleteCatError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              disabled={deletingCatBusy}
              onClick={() => setDeletingCategory(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deletingCatBusy}
              onClick={handleConfirmDeleteCategory}
            >
              {deletingCatBusy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Deleting…
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete category
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Variant Dialog */}
      <Dialog
        open={Boolean(variantTarget)}
        onOpenChange={(open) => {
          if (!open) setVariantTarget(null);
        }}
      >
        <DialogContent className="w-[min(94vw,28rem)]">
          <DialogHeader>
            <DialogTitle>Add pricing variant</DialogTitle>
            <DialogDescription>
              {variantTarget
                ? `Create a tier or length variant for "${variantTarget.name}".`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <form action={variantAction} className="space-y-4">
            <input
              type="hidden"
              name="service_id"
              value={variantTarget?.id ?? ""}
            />
            {variantState.error ? (
              <div
                role="alert"
                className="rounded-lg border border-[#E7C0B8] bg-danger-soft px-3 py-2 text-xs text-danger"
              >
                {variantState.error}
              </div>
            ) : null}
            <div>
              <Label htmlFor="var-name">
                Variant name <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="var-name"
                name="name"
                placeholder="e.g. Long Hair, Creative Director"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="var-price">
                  Price ({currencyCode}) <span aria-hidden="true">*</span>
                </Label>
                <Input
                  id="var-price"
                  name="price"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                />
              </div>
              <div>
                <Label htmlFor="var-duration">
                  Duration (min) <span aria-hidden="true">*</span>
                </Label>
                <Input
                  id="var-duration"
                  name="duration_minutes"
                  type="number"
                  min="5"
                  max="600"
                  defaultValue={variantTarget?.duration_minutes ?? 60}
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => setVariantTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSavingVariant}>
                {isSavingVariant ? "Adding…" : "Add Variant"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
