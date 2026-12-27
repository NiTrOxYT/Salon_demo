"use client";

import { useActionState } from "react";
import { Loader2, MessageSquarePlus } from "lucide-react";
import { addCustomerNoteAction } from "../actions/customer.actions";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea } from "@/components/ui/input";
import type { ActionResult } from "@/types/common.types";

const initialResult: ActionResult = { success: false };

export function CustomerNoteForm({ customerId }: { customerId: string }) {
  const [state, formAction, isPending] = useActionState(
    addCustomerNoteAction,
    initialResult,
  );

  return (
    <form action={formAction} className="space-y-3 border-b border-border pb-4 mb-4">
      <input type="hidden" name="customer_id" value={customerId} />
      {state.error ? (
        <p role="alert" className="text-xs text-danger">
          {state.error}
        </p>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <Label htmlFor="note-type">Note type</Label>
          <Select id="note-type" name="note_type" defaultValue="consultation" className="min-h-[38px] text-xs">
            <option value="consultation">Consultation Note</option>
            <option value="allergy_preference">Allergy / Preference</option>
            <option value="general">General</option>
            <option value="photo">Before/After Reference</option>
          </Select>
        </div>
        <div className="flex items-end pb-2">
          <label className="inline-flex items-center gap-2 text-xs text-deep-espresso cursor-pointer">
            <input type="checkbox" name="consent_verified" className="h-3.5 w-3.5 accent-caramel" />
            Client consent verified
          </label>
        </div>
      </div>
      <Textarea
        name="content"
        rows={2}
        placeholder="Record hair formula, skin reactions, or consultation details…"
        required
      />
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Add Note
        </Button>
      </div>
    </form>
  );
}
