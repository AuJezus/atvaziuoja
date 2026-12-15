import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cityFromWaitlistSource,
  isServedAddress,
  waitlistCityOf,
  waitlistSource,
} from "./service-area";

test("Vilnius city and district are served", () => {
  assert.equal(
    isServedAddress({ city: "Vilnius", municipality: "Vilniaus m. sav." }),
    true,
  );
  assert.equal(
    isServedAddress({ city: "Avižieniai", municipality: "Vilniaus r. sav." }),
    true,
  );
  assert.equal(isServedAddress({ city: "Vilnius", municipality: null }), true);
});

test("other cities are not served", () => {
  assert.equal(
    isServedAddress({ city: "Kaunas", municipality: "Kauno m. sav." }),
    false,
  );
  assert.equal(isServedAddress({ city: "Klaipėda" }), false);
  assert.equal(
    isServedAddress({ city: "Trakai", municipality: "Trakų r. sav." }),
    false,
  );
});

test("an address with no place data is let through", () => {
  assert.equal(isServedAddress(null), true);
  assert.equal(isServedAddress({ city: null, municipality: null }), true);
});

test("waitlist city round-trips through the lead source", () => {
  assert.equal(
    waitlistCityOf({ city: "Kaunas", municipality: "Kauno m. sav." }),
    "Kaunas",
  );
  assert.equal(waitlistCityOf({ municipality: "Kauno r. sav." }), "Kauno");
  assert.equal(cityFromWaitlistSource(waitlistSource("Kaunas")), "Kaunas");
  assert.equal(cityFromWaitlistSource("hero"), null);
});
