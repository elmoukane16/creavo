import { test } from "node:test";
import assert from "node:assert/strict";
import { passwordChangeMessage } from "../src/lib/auth-errors.ts";

test("reusing the current password asks for a different one", () => {
  assert.equal(passwordChangeMessage("same_password"), "Choose a password different from your current one.");
});

test("other password change failures point back to the email link", () => {
  for (const code of ["session_not_found", undefined]) {
    assert.equal(passwordChangeMessage(code), "Could not change the password. Open the link from your email again.");
  }
});
