"use client";

import { useActionState, useState } from "react";
import { AlertCircle, FolderPlus, Loader2, Pencil, Plus, Search, Sparkles } from "lucide-react";
import {
  addServiceVariantAction,
  createServiceCategoryAction,
  saveServiceAction,
  toggleServiceStatusAction,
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
  const [variantTarget, setVariantTarget] = useState<ServiceWithRelations | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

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
      const result = await createServiceCategoryAction(prev, formData);
      if (result.success) {
        setCategoryDialogOpen(false);
      }
      return result;
    },
    initialResult,
  );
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
            {categories.map((cat) => (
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
              onClick={() => setCategoryDialogOpen(true)}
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
                {categories.map((cat) => (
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

      {/* New Category Dialog */}
      <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent className="w-[min(94vw,26rem)]">
          <DialogHeader>
            <DialogTitle>New category</DialogTitle>
            <DialogDescription>
              Group services into clear sections like Hair, Facial, or Spa.
            </DialogDescription>
          </DialogHeader>
          <form action={catAction} className="space-y-4">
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
                placeholder="e.g. Hair Colour"
                required
              />
            </div>
            <div>
              <Label htmlFor="cat-desc">Description</Label>
              <Textarea
                id="cat-desc"
                name="description"
                placeholder="Optional note for staff and guests."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCategoryDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSavingCat}>
                {isSavingCat ? "Creating…" : "Create Category"}
              </Button>
            </div>
          </form>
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
