import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyCustomerSegment,
  parseTags,
} from "../../src/features/customers/services/customer-segmentation";

describe("Customer CRM segmentation & tags", () => {
  const now = new Date("2026-12-28T00:00:00Z").getTime();

  it("classifies frequent, new, inactive, and regular customers", () => {
    assert.equal(
      classifyCustomerSegment(4, "2026-12-20T00:00:00Z", "2026-01-01T00:00:00Z", now),
      "frequent",
    );
    assert.equal(
      classifyCustomerSegment(0, null, "2026-12-25T00:00:00Z", now),
      "new",
    );
    assert.equal(
      classifyCustomerSegment(2, "2026-09-01T00:00:00Z", "2026-01-01T00:00:00Z", now),
      "inactive",
    );
    assert.equal(
      classifyCustomerSegment(2, "2026-12-10T00:00:00Z", "2026-05-01T00:00:00Z", now),
      "regular",
    );
  });

  it("deduplicates and trims comma-separated tags", () => {
    assert.deepEqual(parseTags(" VIP, bridal, VIP ,  "), ["VIP", "bridal"]);
    assert.deepEqual(parseTags(""), []);
  });
});
