import assert from "node:assert/strict";
import { test } from "node:test";
import { allowanceWarning } from "./sms-allowance";

test("warns once at 90% and once when the allowance is used up", () => {
  assert.equal(allowanceWarning(179, 200, 30), null);
  assert.match(allowanceWarning(180, 200, 30)!, /180 iš 200/);
  assert.equal(allowanceWarning(181, 200, 30), null);
  assert.match(allowanceWarning(200, 200, 30)!, /išnaudotas/);
  assert.equal(allowanceWarning(201, 200, 30), null);
});

test("an unlimited plan never warns", () => {
  assert.equal(allowanceWarning(5000, 0, 30), null);
});
