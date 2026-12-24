import assert from "node:assert/strict";
import test from "node:test";
import {
  accountEmailSchema, accountLoginPasswordSchema, accountNewPasswordSchema, accountPasswordRequirements,
  accountRegistrationSchema, accountVerificationCodeSchema,
} from "./account-registration.ts";

test("registration trims contact details and accepts Vietnamese names without changing passwords", () => {
  const password = " Memora1! ";
  const registration = accountRegistrationSchema.parse({
    fullName: "  Nguyễn Thị Hương  ", email: "  huong@example.test  ", password, confirmPassword: password,
  });
  assert.equal(registration.fullName, "Nguyễn Thị Hương");
  assert.equal(registration.email, "huong@example.test");
  assert.equal(registration.password, password);
  assert.equal(accountEmailSchema.safeParse("huong@").success, false);
  assert.equal(accountRegistrationSchema.safeParse({ ...registration, fullName: "  " }).success, false);
});

test("reset and registration use the same policy displayed by the checklist", () => {
  for (const password of ["Short1!", "lowercase1!", "Surname!", "Surname1", "Memora1!", "M1!".repeat(43)]) {
    const values = { password, confirmPassword: password };
    const matches = accountPasswordRequirements.every(({ check }) => check.safeParse(password).success);
    assert.equal(accountNewPasswordSchema.safeParse(values).success, matches);
    assert.equal(accountRegistrationSchema.safeParse({ ...values, email: "qa@example.test", fullName: "Test Customer" }).success, matches);
  }
  const invalid = accountNewPasswordSchema.safeParse({ password: "Memora1!", confirmPassword: "Memora1?" });
  assert.deepEqual(invalid.error.issues[0].path, ["confirmPassword"]);
  assert.equal(accountLoginPasswordSchema.parse(" oldpassword "), " oldpassword ");
});

test("verification preserves leading zeroes and accepts exactly six digits", () => {
  assert.equal(accountVerificationCodeSchema.parse("012345"), "012345");
  for (const input of ["12345", "1234567", "abcdef", "01234 ", 123456]) {
    assert.equal(accountVerificationCodeSchema.safeParse(input).success, false);
  }
});
