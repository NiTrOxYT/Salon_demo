import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getPipelineStage,
  isWalkInCustomerName,
  resolveBookingSourceForCustomer,
  WALK_IN_SENTINEL,
} from "../../src/features/appointments/utils/pipeline";

describe("Appointments pipeline & walk-in source", () => {
  it("maps appointment statuses to booked, upcoming, ongoing, completed, or dropped", () => {
    assert.equal(getPipelineStage("booked"), "booked");
    assert.equal(getPipelineStage("confirmed"), "upcoming");
    assert.equal(getPipelineStage("checked_in"), "ongoing");
    assert.equal(getPipelineStage("in_service"), "ongoing");
    assert.equal(getPipelineStage("completed"), "completed");
    assert.equal(getPipelineStage("cancelled"), "dropped");
    assert.equal(getPipelineStage("no_show"), "dropped");
  });

  it("forces booking source to walk_in when walk-in customer is chosen", () => {
    assert.equal(isWalkInCustomerName("Walk-in Guest"), true);
    assert.equal(isWalkInCustomerName("walk in"), true);
    assert.equal(isWalkInCustomerName("Priyanka Sen"), false);

    assert.equal(
      resolveBookingSourceForCustomer({
        customerId: WALK_IN_SENTINEL,
        selectedSource: "staff",
      }),
      "walk_in",
    );
    assert.equal(
      resolveBookingSourceForCustomer({
        customerId: "11111111-1111-4111-8111-111111111111",
        customerName: "Walk-in Guest",
        selectedSource: "phone",
      }),
      "walk_in",
    );
    assert.equal(
      resolveBookingSourceForCustomer({
        customerId: "11111111-1111-4111-8111-111111111111",
        customerName: "Priyanka Sen",
        selectedSource: "phone",
      }),
      "phone",
    );
  });
});
