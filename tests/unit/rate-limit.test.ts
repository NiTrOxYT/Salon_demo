import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkRateLimit } from "../../src/lib/utils/rate-limit";

describe("Public booking rate limiter", () => {
  it("allows requests within limit and blocks excess inside window", () => {
    const key = `test-${Date.now()}`;
    const start = 1_000_000;
    assert.equal(checkRateLimit(key, 2, 10_000, start).allowed, true);
    assert.equal(checkRateLimit(key, 2, 10_000, start + 1000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 10_000, start + 2000).allowed, false);
    // Window expires
    assert.equal(checkRateLimit(key, 2, 10_000, start + 11_000).allowed, true);
  });
});
