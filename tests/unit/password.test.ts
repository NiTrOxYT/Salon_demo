import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  generateSessionToken,
  hashOpaqueToken,
  hashPassword,
  verifyPassword,
} from "../../src/lib/auth/password";

describe("Password hashing & session tokens", () => {
  it("hashes and verifies passwords with random salt", () => {
    const hash1 = hashPassword("correct-horse-battery-staple");
    const hash2 = hashPassword("correct-horse-battery-staple");
    assert.notEqual(hash1, hash2);
    assert.equal(verifyPassword("correct-horse-battery-staple", hash1), true);
    assert.equal(verifyPassword("wrong-password", hash1), false);
    assert.equal(verifyPassword("anything", "malformed-hash"), false);
  });

  it("generates opaque tokens and hashes them deterministically", () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();
    assert.notEqual(t1, t2);
    assert.ok(t1.length >= 32);
    assert.equal(hashOpaqueToken(t1), hashOpaqueToken(t1));
    assert.notEqual(hashOpaqueToken(t1), t1);
  });
});
