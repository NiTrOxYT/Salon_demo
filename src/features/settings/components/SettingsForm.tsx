"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { updateSalonSettingsAction } from "../actions/settings.actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import type { ActionResult } from "@/types/common.types";

const initialResult: ActionResult = { success: false };

interface SettingsFormProps {
  canManage: boolean;
  salon: {
    name: string;
    legal_name: string | null;
    email: string | null;
    phone: string | null;
    website: string | null;
    gstin: string | null;
    logo_url: string | null;
    currency_code: string;
    timezone: string;
  };
  branch: {
    name: string;
    address_line1: string | null;
    city: string | null;
    state: string | null;
    postal_code: string | null;
  } | null;
  settings: {
    tax_enabled: boolean;
    default_tax_rate: number;
    tax_label: string;
    invoice_prefix: string;
    invoice_footer_note: string | null;
    booking_slot_interval_minutes: number;
    default_buffer_minutes: number;
  } | null;
}

export function SettingsForm({
  canManage,
  salon,
  branch,
  settings,
}: SettingsFormProps) {
  const [state, formAction, isPending] = useActionState(
    updateSalonSettingsAction,
    initialResult,
  );

  return (
    <form action={formAction} className="space-y-6">
      {state.error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#E7C0B8] bg-danger-soft px-4 py-3 text-xs text-danger"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      ) : null}

      {state.success ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#CFD8C2] bg-success-soft px-4 py-3 text-xs text-[#435036]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Salon settings saved successfully.</span>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Salon Identity</CardTitle>
          <CardDescription>
            Your salon&apos;s own business branding — kept completely separate
            from the AVENIQ SalonOS platform brand.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="salon_name">Salon display name *</Label>
            <Input
              id="salon_name"
              name="salon_name"
              defaultValue={salon.name}
              disabled={!canManage}
              required
            />
          </div>
          <div>
            <Label htmlFor="legal_name">Legal business name</Label>
            <Input
              id="legal_name"
              name="legal_name"
              defaultValue={salon.legal_name ?? ""}
              disabled={!canManage}
            />
          </div>
          <div>
            <Label htmlFor="email">Business email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={salon.email ?? ""}
              disabled={!canManage}
            />
          </div>
          <div>
            <Label htmlFor="phone">Business phone</Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={salon.phone ?? ""}
              disabled={!canManage}
            />
          </div>
          <div>
            <Label htmlFor="website">Website URL</Label>
            <Input
              id="website"
              name="website"
              type="url"
              placeholder="https://"
              defaultValue={salon.website ?? ""}
              disabled={!canManage}
            />
          </div>
          <div>
            <Label htmlFor="logo_url">Logo image URL</Label>
            <Input
              id="logo_url"
              name="logo_url"
              type="url"
              placeholder="https://"
              defaultValue={salon.logo_url ?? ""}
              disabled={!canManage}
            />
          </div>
          <div>
            <Label htmlFor="gstin">GSTIN / Tax Registration</Label>
            <Input
              id="gstin"
              name="gstin"
              defaultValue={salon.gstin ?? ""}
              disabled={!canManage}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="currency_code">Currency</Label>
              <Input
                id="currency_code"
                name="currency_code"
                maxLength={3}
                defaultValue={salon.currency_code}
                disabled={!canManage}
                required
              />
            </div>
            <div>
              <Label htmlFor="timezone">Timezone</Label>
              <Input
                id="timezone"
                name="timezone"
                defaultValue={salon.timezone}
                disabled={!canManage}
                required
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Primary Branch</CardTitle>
          <CardDescription>
            Address and identity for your flagship salon studio.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="branch_name">Branch name *</Label>
            <Input
              id="branch_name"
              name="branch_name"
              defaultValue={branch?.name ?? "Flagship Studio"}
              disabled={!canManage}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="address_line1">Street address</Label>
            <Input
              id="address_line1"
              name="address_line1"
              defaultValue={branch?.address_line1 ?? ""}
              disabled={!canManage}
            />
          </div>
          <div>
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              name="city"
              defaultValue={branch?.city ?? ""}
              disabled={!canManage}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="state">State</Label>
              <Input
                id="state"
                name="state"
                defaultValue={branch?.state ?? ""}
                disabled={!canManage}
              />
            </div>
            <div>
              <Label htmlFor="postal_code">Postal code</Label>
              <Input
                id="postal_code"
                name="postal_code"
                defaultValue={branch?.postal_code ?? ""}
                disabled={!canManage}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Invoicing, Tax &amp; Booking Defaults</CardTitle>
          <CardDescription>
            Prepares GST-ready invoice defaults and slot intervals used across
            future billing and booking modules.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-deep-espresso cursor-pointer">
              <input
                type="checkbox"
                name="tax_enabled"
                defaultChecked={settings?.tax_enabled ?? true}
                disabled={!canManage}
                className="h-4 w-4 accent-caramel"
              />
              Enable configurable tax on invoices
            </label>
          </div>
          <div>
            <Label htmlFor="tax_label">Tax label</Label>
            <Input
              id="tax_label"
              name="tax_label"
              defaultValue={settings?.tax_label ?? "GST"}
              disabled={!canManage}
              required
            />
          </div>
          <div>
            <Label htmlFor="default_tax_rate">Default tax rate (%)</Label>
            <Input
              id="default_tax_rate"
              name="default_tax_rate"
              type="number"
              step="0.5"
              min="0"
              max="100"
              defaultValue={settings?.default_tax_rate ?? 18}
              disabled={!canManage}
              required
            />
          </div>
          <div>
            <Label htmlFor="invoice_prefix">Invoice prefix</Label>
            <Input
              id="invoice_prefix"
              name="invoice_prefix"
              defaultValue={settings?.invoice_prefix ?? "INV"}
              disabled={!canManage}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="booking_slot_interval_minutes">Slot step (min)</Label>
              <Input
                id="booking_slot_interval_minutes"
                name="booking_slot_interval_minutes"
                type="number"
                min="5"
                max="60"
                defaultValue={settings?.booking_slot_interval_minutes ?? 15}
                disabled={!canManage}
                required
              />
            </div>
            <div>
              <Label htmlFor="default_buffer_minutes">Default buffer (min)</Label>
              <Input
                id="default_buffer_minutes"
                name="default_buffer_minutes"
                type="number"
                min="0"
                max="120"
                defaultValue={settings?.default_buffer_minutes ?? 10}
                disabled={!canManage}
                required
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="invoice_footer_note">Invoice footer note</Label>
            <Textarea
              id="invoice_footer_note"
              name="invoice_footer_note"
              defaultValue={settings?.invoice_footer_note ?? ""}
              disabled={!canManage}
            />
          </div>
        </CardContent>
      </Card>

      {canManage ? (
        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving settings…
              </>
            ) : (
              "Save Settings"
            )}
          </Button>
        </div>
      ) : null}
    </form>
  );
}
