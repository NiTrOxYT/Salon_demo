import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ACTIVE_NAV_ITEMS,
  getDefaultNavHrefsForRole,
  getVisibleNavItems,
} from "../../src/config/navigation.config";

describe("Role navigation tab visibility", () => {
  it("always returns every tab for owner regardless of overrides", () => {
    const items = getVisibleNavItems("owner", { owner: ["/my-day"] });
    assert.equal(items.length, ACTIVE_NAV_ITEMS.length);
  });

  it("applies custom tab overrides for configurable roles", () => {
    const items = getVisibleNavItems("stylist", {
      stylist: ["/my-day", "/booking"],
    });
    assert.deepEqual(
      items.map((i) => i.href),
      ["/my-day", "/booking"],
    );
  });

  it("falls back to RBAC defaults when no override exists", () => {
    const defaults = getDefaultNavHrefsForRole("stylist");
    const items = getVisibleNavItems("stylist", {});
    assert.deepEqual(
      items.map((i) => i.href),
      defaults,
    );
    assert.equal(defaults.includes("/employees"), false);
    assert.equal(defaults.includes("/my-day"), true);
  });
});
