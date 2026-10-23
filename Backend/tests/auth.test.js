import test from "node:test";
import assert from "node:assert/strict";
import { validateCredentials } from "../utils/auth.js";

const validRegistration = {
  fullName: "Test User",
  email: "test@example.com",
  mobile: "+919876543210",
  password: "a-strong-password",
  role: "patient",
};

test("accepts a valid account registration payload", () => {
  assert.deepEqual(validateCredentials(validRegistration), []);
});

test("rejects a short password and unsupported account role", () => {
  const errors = validateCredentials({
    ...validRegistration,
    password: "short",
    role: "admin",
  });
  assert.equal(errors.length, 2);
  assert.match(errors[0], /Password/);
  assert.match(errors[1], /role/);
});

test("rejects malformed email addresses and mobile numbers", () => {
  const errors = validateCredentials({
    ...validRegistration,
    email: "not-an-email",
    mobile: "12ab",
  });
  assert.equal(errors.length, 2);
});
