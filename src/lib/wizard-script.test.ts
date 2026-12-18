import assert from "node:assert/strict";
import { test } from "node:test";
import { scriptedSummary, tappedSuggestion } from "./wizard-script";

test("a chip answer is recognised whatever its case or accents", () => {
  const chips = ["Gipso kartonas", "Betonas", "Nežinau"];
  assert.equal(tappedSuggestion("Betonas", chips), true);
  assert.equal(tappedSuggestion("nezinau", chips), true);
  assert.equal(tappedSuggestion(" gipso  kartonas ", chips), true);
});

test("a typed answer is left for the model", () => {
  const chips = ["Gipso kartonas", "Betonas", "Nežinau"];
  assert.equal(tappedSuggestion("betonas, bet sena siena", chips), false);
  assert.equal(tappedSuggestion("", chips), false);
  assert.equal(tappedSuggestion("Betonas", []), false);
});

test("the plain brief lists the job and every answer", () => {
  assert.equal(
    scriptedSummary(
      ["TV montavimas"],
      [
        { label: "Sienos tipas", value: "Betonas" },
        { label: "Ar turite laikiklį?", value: "Turiu." },
      ],
    ),
    "TV montavimas. Sienos tipas: Betonas. Ar turite laikiklį: Turiu.",
  );
});
