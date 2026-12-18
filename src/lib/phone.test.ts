import assert from "node:assert/strict";
import { test } from "node:test";
import { isAcceptedPhone, isForeignPhone, isLithuanianMobile } from "./phone";
import {
  normalizePhone,
  textsAbroadAllowed,
  canText,
} from "./notifications-phone";

test("Lithuanian mobiles in every usual spelling", () => {
  for (const phone of [
    "+37061234567",
    "370 612 34567",
    "861234567",
    "061234567",
    "+370 (612) 34-567",
  ]) {
    assert.equal(isLithuanianMobile(phone), true, phone);
    assert.equal(isAcceptedPhone(phone), true, phone);
    assert.equal(normalizePhone(phone), "+37061234567", phone);
  }
});

test("full numbers from other countries are accepted", () => {
  for (const phone of [
    "+447911123456",
    "0048 601 234 567",
    "+1 415 555 2671",
    "+380501234567",
    "+37125551234",
  ]) {
    assert.equal(isForeignPhone(phone), true, phone);
    assert.equal(isAcceptedPhone(phone), true, phone);
  }
  assert.equal(normalizePhone("0048 601 234 567"), "+48601234567");
});

test("typos and landlines are still refused", () => {
  for (const phone of [
    "",
    "6123456",
    "+3706123456",
    "+370612345678",
    "+37052089246",
    "7911123456",
    "+12345",
    "+0123456789",
    "abc",
  ]) {
    assert.equal(isAcceptedPhone(phone), false, phone);
  }
});

test("texts stay inside Lithuania unless switched on", () => {
  assert.equal(canText("+37061234567", {}), true);
  assert.equal(canText("+447911123456", {}), false);
  assert.equal(canText("+447911123456", { SMS_ABROAD: "1" }), true);
  assert.equal(textsAbroadAllowed({ SMS_ABROAD: "0" }), false);
});
