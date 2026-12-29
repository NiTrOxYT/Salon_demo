import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  filterAndGroupServices,
  getCategoryOptions,
  type BookableService,
} from "../../src/app/(public)/booking/service-picker.utils";

const SAMPLE: BookableService[] = [
  { id: "1", name: "Signature Haircut", description: "Wash and precision cut", price: 1800, duration_minutes: 60, category_name: "Hair" },
  { id: "2", name: "Keratin Ritual", description: "Smoothing treatment", price: 6500, duration_minutes: 150, category_name: "Hair" },
  { id: "3", name: "Hydra-Glow Facial", description: "Deep hydration", price: 3200, duration_minutes: 75, category_name: "Facial" },
  { id: "4", name: "Consultation", description: null, price: 0, duration_minutes: 15, category_name: null },
];

describe("Booking service picker helpers", () => {
  it("counts categories preserving catalog order and buckets null as Other", () => {
    assert.deepEqual(getCategoryOptions(SAMPLE), [
      { name: "Hair", count: 2 },
      { name: "Facial", count: 1 },
      { name: "Other", count: 1 },
    ]);
  });

  it("filters by category and matches search across name, category, and description", () => {
    assert.equal(filterAndGroupServices(SAMPLE, "Hair", "").length, 1);
    assert.equal(filterAndGroupServices(SAMPLE, "Hair", "")[0]?.services.length, 2);
    const hit = filterAndGroupServices(SAMPLE, "all", "hydration");
    assert.equal(hit.length, 1);
    assert.equal(hit[0]?.services[0]?.id, "3");
    assert.equal(filterAndGroupServices(SAMPLE, "Hair", "hydration").length, 0);
  });
});
