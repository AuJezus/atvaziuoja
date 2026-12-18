import assert from "node:assert/strict";
import { test } from "node:test";
import { namesAnotherPlace, rankServedFirst } from "./address-search";

test("a bare street and number gets the Vilnius search", () => {
  for (const typed of [
    "gedimino 9",
    "Vėtrungių g. 11-46",
    "zirmunu 102-23",
    "Kauno g. 16-160",
    "Trakų g. 5",
    "kauno 16",
    "Ukmergės g. 300F",
    "Birželio 23-iosios g. 10",
  ]) {
    assert.equal(namesAnotherPlace(typed), false, typed);
  }
});

test("a typed town is searched as typed", () => {
  for (const typed of [
    "Savanorių 100 Kaunas",
    "Karaliaučiaus g. 3, Kaunas",
    "taikos 5 klaipėda",
    "Gedimino 9 Vilnius",
    "gedimino 9, vilniuje",
    "tilzes 10 siauliuose",
  ]) {
    assert.equal(namesAnotherPlace(typed), true, typed);
  }
});

test("served addresses come first and keep their order", () => {
  const ranked = rankServedFirst([
    { id: 1, municipality: "Šiaulių m. sav." },
    { id: 2, municipality: "Vilniaus m. sav." },
    { id: 3, municipality: null, city: null },
    { id: 4, municipality: "Vilniaus r. sav." },
  ]);
  assert.deepEqual(
    ranked.map((item) => item.id),
    [2, 4, 1, 3],
  );
});
