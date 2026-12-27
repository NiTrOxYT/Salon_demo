import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertPermission,
  AuthorizationError,
  hasAnyPermission,
  hasPermission,
} from "../../src/lib/permissions/check-permission";

describe("RBAC permissions matrix", () => {
  it("grants owner full management permissions", () => {
    assert.equal(hasPermission("owner", "services:manage"), true);
    assert.equal(hasPermission("owner", "members:manage"), true);
    assert.equal(hasPermission("owner", "dashboard:financials"), true);
    assert.equal(hasPermission("owner", "settings:manage"), true);
  });

  it("restricts stylist from financial and settings management", () => {
    assert.equal(hasPermission("stylist", "appointments:view_assigned"), true);
    assert.equal(hasPermission("stylist", "dashboard:financials"), false);
    assert.equal(hasPermission("stylist", "services:manage"), false);
    assert.equal(hasPermission("stylist", "settings:manage"), false);
    assert.throws(
      () => assertPermission("stylist", "billing:refund"),
      AuthorizationError,
    );
  });

  it("grants accountant financial reporting without inventory write", () => {
    assert.equal(hasPermission("accountant", "reports:view"), true);
    assert.equal(hasPermission("accountant", "expenses:manage"), true);
    assert.equal(hasPermission("accountant", "inventory:manage"), false);
  });

  it("grants inventory manager inventory access only", () => {
    assert.equal(hasPermission("inventory_manager", "inventory:manage"), true);
    assert.equal(hasPermission("inventory_manager", "billing:manage"), false);
    assert.equal(
      hasAnyPermission("inventory_manager", ["billing:manage", "inventory:view"]),
      true,
    );
  });
});
