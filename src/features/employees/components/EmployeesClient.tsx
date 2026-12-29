"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, CheckCircle2, ImagePlus, Loader2, Pencil, Plus, Trash2, UserCog } from "lucide-react";
import {
  recordAttendanceAction,
  saveEmployeeProfileAction,
  updateCommissionStatusAction,
} from "../actions/employee.actions";
import type {
  AttendanceRecord,
  CommissionLedgerItem,
  EmployeeProfileRecord,
} from "../types/employee.types";
import { formatCurrency } from "@/lib/formatting/currency";
import { formatShortDate } from "@/lib/formatting/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

const MODEL_LABELS: Record<EmployeeProfileRecord["compensation_model"], string> = {
  fixed_salary: "Fixed Salary",
  percentage_commission: "Commission Only",
  salary_plus_commission: "Salary + Commission",
};

const initialResult: ActionResult = { success: false };

function toInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
}

/** Center-crop and compress any uploaded photo to 320x320 WebP (JPEG fallback for Safari). */
async function fileToWebpAvatar(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file.");
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Image must be under 8 MB.");
  }

  let bitmap: ImageBitmap | null = null;
  let imgEl: HTMLImageElement | null = null;
  let objectUrl: string | null = null;

  try {
    let srcW = 0;
    let srcH = 0;
    let drawable: CanvasImageSource;

    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(file);
        srcW = bitmap.width;
        srcH = bitmap.height;
        drawable = bitmap;
      } catch {
        // Fallback below for Safari edge formats
      }
    }

    if (!bitmap) {
      objectUrl = URL.createObjectURL(file);
      imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Could not decode image."));
        el.src = objectUrl!;
      });
      srcW = imgEl.naturalWidth;
      srcH = imgEl.naturalHeight;
      drawable = imgEl;
    }

    const size = 320;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable in this browser.");

    const minSide = Math.min(srcW, srcH);
    const sx = (srcW - minSide) / 2;
    // Slight upper bias preserves heads/faces in portrait selfies
    const sy = Math.min(srcH - minSide, Math.max(0, (srcH - minSide) * 0.25));
    ctx.drawImage(drawable!, sx, sy, minSide, minSide, 0, 0, size, size);

    // Prefer WebP; Safari silently returns PNG for image/webp so fall back to compact JPEG
    const webp = canvas.toDataURL("image/webp", 0.84);
    const mime = webp.startsWith("data:image/webp;base64,")
      ? "image/webp"
      : "image/jpeg";
    const encoded =
      mime === "image/webp" ? webp : canvas.toDataURL("image/jpeg", 0.84);
    if (encoded.length > 195_000) {
      return canvas.toDataURL(mime, 0.68);
    }
    return encoded;
  } finally {
    bitmap?.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

interface EmployeesClientProps {
  employees: EmployeeProfileRecord[];
  commissions: CommissionLedgerItem[];
  attendance: AttendanceRecord[];
  todayDate: string;
  currencyCode: string;
  canManage: boolean;
}

export function EmployeesClient({
  employees,
  commissions,
  attendance,
  todayDate,
  currencyCode,
  canManage,
}: EmployeesClientProps) {
  const [tab, setTab] = useState<"team" | "commissions" | "attendance">("team");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeProfileRecord | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string>("");
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [processingAvatar, setProcessingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const openNewDialog = () => {
    setEditing(null);
    setAvatarUrl("");
    setAvatarError(null);
    setDialogOpen(true);
  };

  const openEditDialog = (emp: EmployeeProfileRecord) => {
    setEditing(emp);
    setAvatarUrl(emp.avatar_url ?? "");
    setAvatarError(null);
    setDialogOpen(true);
  };

  async function handleAvatarSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarError(null);
    setProcessingAvatar(true);
    try {
      const encoded = await fileToWebpAvatar(file);
      setAvatarUrl(encoded);
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : "Could not process image.",
      );
    } finally {
      setProcessingAvatar(false);
    }
  }

  const money = (v: number) => formatCurrency(v, currencyCode);

  const [saveState, saveAction, isSaving] = useActionState(
    async (prev: ActionResult, fd: FormData) => {
      const res = await saveEmployeeProfileAction(prev, fd);
      if (res.success) {
        setDialogOpen(false);
        setEditing(null);
      }
      return res;
    },
    initialResult,
  );

  const [attState, attAction, isSavingAtt] = useActionState(
    recordAttendanceAction,
    initialResult,
  );

  async function handleCommissionStatus(id: string, status: "approved" | "paid") {
    setActionError(null);
    const res = await updateCommissionStatusAction(id, status);
    if (!res.success) setActionError(res.error ?? "Update failed.");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border bg-soft-oat/60 p-1">
          {(
            [
              ["team", `Team (${employees.length})`],
              ["commissions", `Commissions (${commissions.length})`],
              ["attendance", "Attendance"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                tab === key
                  ? "bg-warm-white text-deep-espresso shadow-[var(--shadow-soft)]"
                  : "text-muted-coffee hover:text-deep-espresso"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/appointments">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              Shifts &amp; Leaves
            </Link>
          </Button>
          {canManage ? (
            <Button
              type="button"
              size="sm"
              onClick={openNewDialog}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Employee
            </Button>
          ) : null}
        </div>
      </div>

      {actionError ? (
        <p role="alert" className="rounded-lg border border-[#E7C0B8] bg-danger-soft px-3 py-2 text-xs text-danger">
          {actionError}
        </p>
      ) : null}

      {tab === "team" ? (
        employees.length === 0 ? (
          <Card className="p-6">
            <EmptyState
              icon={UserCog}
              title="No employees added yet"
              description="Add your stylists and staff with salary or commission models."
            />
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {employees.map((emp) => (
              <Card key={emp.id} className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {emp.avatar_url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={emp.avatar_url}
                        alt={emp.full_name}
                        className="h-12 w-12 shrink-0 rounded-full object-cover object-top border border-border bg-soft-oat"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-soft-oat text-sm font-semibold text-caramel border border-border"
                      >
                        {toInitials(emp.full_name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-deep-espresso truncate">
                          {emp.full_name}
                        </h3>
                        <Badge variant={emp.is_active ? "sage" : "neutral"}>
                          {emp.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-coffee mt-0.5">
                        {[emp.title, emp.employee_code, emp.phone]
                          .filter(Boolean)
                          .join(" · ") || "Team member"}
                      </p>
                    </div>
                  </div>
                  {canManage ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => openEditDialog(emp)}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <Badge variant="caramel">
                    {MODEL_LABELS[emp.compensation_model]}
                  </Badge>
                  {emp.base_salary > 0 ? (
                    <Badge variant="neutral">
                      Base: {money(emp.base_salary)}
                    </Badge>
                  ) : null}
                  {emp.compensation_model !== "fixed_salary" ? (
                    <Badge variant="neutral">
                      Commission: {emp.default_commission_pct}%
                    </Badge>
                  ) : null}
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-border/80 pt-3 text-xs">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-coffee">
                      Completed
                    </p>
                    <p className="font-semibold tabular-nums text-deep-espresso">
                      {emp.completed_appointments}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-coffee">
                      Service Value
                    </p>
                    <p className="font-semibold tabular-nums text-deep-espresso">
                      {money(emp.booked_revenue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-coffee">
                      Comm. Due
                    </p>
                    <p className="font-semibold tabular-nums text-caramel">
                      {money(emp.accrued_commission)}
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : null}

      {tab === "commissions" ? (
        <Card className="overflow-hidden">
          {commissions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={UserCog}
                title="No commissions accrued yet"
                description="Commissions generate automatically (separately from salary) when an invoice assigned to a commission-eligible stylist is fully paid."
              />
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label="Commissions ledger"
              className="responsive-table-wrapper"
            >
              <table className="responsive-table text-sm">
                <thead className="bg-soft-oat/60 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-coffee">
                  <tr>
                    <th className="px-5 py-3 border-b border-border">Employee</th>
                    <th className="px-4 py-3 border-b border-border">Invoice</th>
                    <th className="px-4 py-3 border-b border-border">Rate</th>
                    <th className="px-4 py-3 border-b border-border">Commission</th>
                    <th className="px-4 py-3 border-b border-border">Status</th>
                    {canManage ? (
                      <th className="px-5 py-3 border-b border-border text-right">
                        Action
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {commissions.map((c) => (
                    <tr key={c.id}>
                      <th scope="row" className="px-5 py-3 text-left font-medium">
                        {c.employee_name}
                      </th>
                      <td data-label="Invoice" className="px-4 py-3 text-xs">
                        <Link
                          href={`/billing/invoices/${c.invoice_id}`}
                          className="font-mono text-caramel hover:underline"
                        >
                          {c.invoice_number}
                        </Link>
                      </td>
                      <td data-label="Rate" className="px-4 py-3 text-xs tabular-nums text-muted-coffee">
                        {c.commission_pct}% of {money(c.base_amount)}
                      </td>
                      <td data-label="Commission" className="px-4 py-3 font-semibold tabular-nums">
                        {money(c.commission_amount)}
                      </td>
                      <td data-label="Status" className="px-4 py-3">
                        <Badge
                          variant={
                            c.status === "paid"
                              ? "sage"
                              : c.status === "approved"
                                ? "caramel"
                                : "warning"
                          }
                        >
                          {c.status}
                        </Badge>
                      </td>
                      {canManage ? (
                        <td data-label="Action" className="px-5 py-3 text-right">
                          {c.status === "accrued" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleCommissionStatus(c.id, "approved")}
                            >
                              Approve
                            </Button>
                          ) : c.status === "approved" ? (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleCommissionStatus(c.id, "paid")}
                            >
                              Mark Paid
                            </Button>
                          ) : null}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}

      {tab === "attendance" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {canManage ? (
            <Card>
              <CardHeader>
                <CardTitle>Log Attendance</CardTitle>
                <CardDescription>Daily presence record</CardDescription>
              </CardHeader>
              <CardContent>
                <form action={attAction} className="space-y-3">
                  {attState.success ? (
                    <p role="status" className="flex items-center gap-1.5 text-xs text-[#435036]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Attendance saved.
                    </p>
                  ) : null}
                  {attState.error ? (
                    <p role="alert" className="text-xs text-danger">
                      {attState.error}
                    </p>
                  ) : null}
                  <div>
                    <Label htmlFor="att-emp">Employee</Label>
                    <Select id="att-emp" name="employee_id" required>
                      {employees.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.full_name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="att-date">Date</Label>
                      <Input id="att-date" name="work_date" type="date" defaultValue={todayDate} required />
                    </div>
                    <div>
                      <Label htmlFor="att-status">Status</Label>
                      <Select id="att-status" name="status" defaultValue="present">
                        <option value="present">Present</option>
                        <option value="half_day">Half Day</option>
                        <option value="absent">Absent</option>
                        <option value="leave">Leave</option>
                        <option value="holiday">Holiday</option>
                      </Select>
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="att-notes">Notes</Label>
                    <Input id="att-notes" name="notes" placeholder="Optional note" />
                  </div>
                  <Button type="submit" className="w-full" disabled={isSavingAtt || employees.length === 0}>
                    Save Attendance
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card className={canManage ? "lg:col-span-2" : "lg:col-span-3"}>
            <CardHeader>
              <CardTitle>Recent Attendance</CardTitle>
              <CardDescription>Last 50 attendance records</CardDescription>
            </CardHeader>
            <CardContent>
              {attendance.length === 0 ? (
                <p className="text-xs text-muted-coffee">No attendance records logged yet.</p>
              ) : (
                <ul className="divide-y divide-border/70">
                  {attendance.map((a) => (
                    <li key={a.id} className="flex items-center justify-between py-2.5 text-xs">
                      <div>
                        <p className="font-semibold text-deep-espresso">{a.employee_name}</p>
                        <p className="text-muted-coffee">
                          {formatShortDate(a.work_date)}
                          {a.notes ? ` · ${a.notes}` : ""}
                        </p>
                      </div>
                      <Badge variant={a.status === "present" ? "sage" : a.status === "absent" ? "danger" : "warning"}>
                        {a.status.replace("_", " ")}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Employee Profile Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit employee" : "Add employee"}</DialogTitle>
            <DialogDescription>
              Configure profile details, compensation model, and default
              commission rate.
            </DialogDescription>
          </DialogHeader>
          <form key={editing?.id ?? "new"} action={saveAction} className="space-y-4">
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            <input type="hidden" name="avatar_url" value={avatarUrl} />
            {saveState.error ? (
              <p role="alert" className="text-xs text-danger">
                {saveState.error}
              </p>
            ) : null}
            {/* Profile Photo Upload (auto-compressed to 320x320 WebP) */}
            <div className="flex items-center gap-4 rounded-[var(--radius-inner)] border border-border bg-soft-oat/40 p-3">
              {avatarUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={avatarUrl}
                  alt={editing?.full_name || "Stylist preview"}
                  className="h-16 w-16 shrink-0 rounded-full object-cover object-top border border-border bg-warm-white"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-soft-oat text-base font-semibold text-caramel border border-border"
                >
                  {editing ? toInitials(editing.full_name) : <ImagePlus className="h-5 w-5" />}
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-xs font-semibold text-deep-espresso">
                  Profile photo
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarSelect}
                    className="sr-only"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={processingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {processingAvatar ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {avatarUrl ? "Change photo" : "Upload photo"}
                  </Button>
                  {avatarUrl ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setAvatarUrl("");
                        setAvatarError(null);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </Button>
                  ) : null}
                </div>
                {avatarError ? (
                  <p role="alert" className="text-[11px] text-danger">
                    {avatarError}
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-coffee">
                    Auto-cropped square photo (WebP, or JPEG on Safari).
                  </p>
                )}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="em-name">Full name *</Label>
                <Input id="em-name" name="full_name" defaultValue={editing?.full_name ?? ""} required />
              </div>
              <div>
                <Label htmlFor="em-code">Employee code</Label>
                <Input id="em-code" name="employee_code" defaultValue={editing?.employee_code ?? ""} placeholder="EMP-003" />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="em-title">Role / Title</Label>
                <Input id="em-title" name="title" defaultValue={editing?.title ?? ""} placeholder="Senior Stylist" />
              </div>
              <div>
                <Label htmlFor="em-phone">Phone</Label>
                <Input id="em-phone" name="phone" type="tel" defaultValue={editing?.phone ?? ""} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="em-email">Email</Label>
                <Input id="em-email" name="email" type="email" defaultValue={editing?.email ?? ""} />
              </div>
              <div>
                <Label htmlFor="em-joined">Joined on</Label>
                <Input id="em-joined" name="joined_on" type="date" defaultValue={editing?.joined_on ?? ""} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="em-model">Compensation</Label>
                <Select
                  id="em-model"
                  name="compensation_model"
                  defaultValue={editing?.compensation_model ?? "fixed_salary"}
                >
                  <option value="fixed_salary">Fixed Salary</option>
                  <option value="percentage_commission">Commission Only</option>
                  <option value="salary_plus_commission">Salary + Commission</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="em-sal">Base salary</Label>
                <Input id="em-sal" name="base_salary" type="number" min="0" step="100" defaultValue={editing?.base_salary ?? 0} />
              </div>
              <div>
                <Label htmlFor="em-comm">Commission (%)</Label>
                <Input id="em-comm" name="default_commission_pct" type="number" min="0" max="100" step="0.5" defaultValue={editing?.default_commission_pct ?? 0} />
              </div>
            </div>
            <div>
              <Label htmlFor="em-bio">Bio</Label>
              <Textarea id="em-bio" name="bio" rows={2} defaultValue={editing?.bio ?? ""} />
            </div>
            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-deep-espresso cursor-pointer">
                <input type="checkbox" name="is_bookable" defaultChecked={editing?.is_bookable ?? true} className="h-4 w-4 accent-caramel" />
                Bookable on calendar
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-deep-espresso cursor-pointer">
                <input type="checkbox" name="is_active" defaultChecked={editing?.is_active ?? true} className="h-4 w-4 accent-caramel" />
                Active employee
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Saving…
                  </>
                ) : editing ? (
                  "Save Changes"
                ) : (
                  "Add Employee"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
