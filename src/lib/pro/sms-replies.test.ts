import assert from "node:assert/strict";
import { test } from "node:test";
import { readReplyByRules } from "./sms-replies";

test("without the model, replies are sorted by plain words", () => {
  const kind = (text: string) => readReplyByRules(text).kind;
  assert.equal(kind("STOP"), "stop");
  assert.equal(kind("Gerai"), "yes");
  assert.equal(kind("tinka"), "yes");
  assert.equal(kind("Ne"), "no");
  assert.equal(kind("Negaliu"), "no");
  assert.equal(kind("Kiek mokate?"), "question");
  assert.equal(kind("Skambinkite rytoj"), "other");
  assert.equal(readReplyByRules("Gerai").by, "rules");
  assert.equal(readReplyByRules("Kiek mokate?").draft, null);
});
