import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { serviceSchema, serviceVariantSchema } from "../../src/features/services/validations/service.schema";
import { salonSettingsSchema } from "../../src/features/settings/validations/settings.schema";
import { employeeProfileSchema } from "../../src/features/employees/validations/employee.schema";
import { loginSchema } from "../../src/lib/validation/common.schema";

describe("Validation schemas", () => {
  it("accepts valid service payloads and coerces numeric strings", () => {
    const parsed = serviceSchema.safeParse({
      name: "Signature Haircut",
      price: "1800",
      duration_minutes: "60",
      buffer_minutes: "10",
      commission_pct_override: "",
      is_bookable_online: true,
      is_active: true,
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.price, 1800);
      assert.equal(parsed.data.commission_pct_override, null);
    }
  });

  it("rejects negative prices and out-of-range durations", () => {
    const parsed = serviceSchema.safeParse({
      name: "Bad Service",
      price: -50,
      duration_minutes: 2,
    });
    assert.equal(parsed.success, false);
  });

  it("validates service variants", () => {
    const parsed = serviceVariantSchema.safeParse({
      service_id: "41111111-1111-4111-8111-111111111111",
      name: "Long Hair",
      price: 2500,
      duration_minutes: 75,
    });
    assert.equal(parsed.success, true);
  });

  it("validates salon settings schema", () => {
    const parsed = salonSettingsSchema.safeParse({
      salon_name: "Atelier Aura",
      currency_code: "INR",
      timezone: "Asia/Kolkata",
      branch_name: "Flagship",
      default_tax_rate: 18,
      tax_label: "GST",
      invoice_prefix: "AA",
      booking_slot_interval_minutes: 15,
      default_buffer_minutes: 10,
    });
    assert.equal(parsed.success, true);
  });

  it("rejects invalid login emails and short passwords", () => {
    assert.equal(loginSchema.safeParse({ email: "not-an-email", password: "123" }).success, false);
    assert.equal(loginSchema.safeParse({ email: "owner@salon.com", password: "strongpassword" }).success, true);
  });

  it("validates stylist avatar_url to WebP/JPEG data URLs or safe paths", () => {
    const base = { full_name: "Ana Sen", compensation_model: "fixed_salary" as const };
    assert.equal(employeeProfileSchema.safeParse({ ...base, avatar_url: "" }).success, true);
    assert.equal(employeeProfileSchema.safeParse({ ...base, avatar_url: "data:image/webp;base64,UklGRh4AAABXRUJQ" }).success, true);
    assert.equal(employeeProfileSchema.safeParse({ ...base, avatar_url: "data:image/jpeg;base64,/9j/4AAQSkZJRg==" }).success, true);
    assert.equal(employeeProfileSchema.safeParse({ ...base, avatar_url: "https://example.com/a.webp" }).success, true);
    assert.equal(employeeProfileSchema.safeParse({ ...base, avatar_url: "javascript:alert(1)" }).success, false);
    assert.equal(employeeProfileSchema.safeParse({ ...base, avatar_url: "data:image/svg+xml;base64,PHN2Zz4=" }).success, false);
  });

  it("normalizes phone numbers to digits for customer login lookup", async () => {
    const { normalizePhoneDigits } = await import("../../src/lib/auth/customer-session");
    assert.equal(normalizePhoneDigits("+91 98111-00001"), "919811100001");
    assert.equal(normalizePhoneDigits("(981) 110 0001"), "9811100001");
    assert.equal(normalizePhoneDigits(""), "");
  });
});
