import assert from "node:assert/strict";
import { test } from "node:test";
import { proLoginEmail, proOfferEmail, proWelcomeEmail } from "./emails";

const link = "https://atvaziuoja.lt/paskyra/prisijungti/abc";

test("welcome email follows the fixer's language", () => {
  const lt = proWelcomeEmail({ name: "Jonas Jonaitis", locale: "lt" }, link);
  const ru = proWelcomeEmail({ name: "Иван Петров", locale: "ru" }, link);
  const en = proWelcomeEmail({ name: "John Smith", locale: "en" }, link);
  assert.match(lt.subject, /Sveiki/);
  assert.match(lt.html, /Sveiki, Jonas</);
  assert.match(ru.html, /Здравствуйте, Иван</);
  assert.match(en.html, /Welcome, John</);
  for (const mail of [lt, ru, en]) {
    assert.ok(mail.html.includes(link));
    // The address to come back to later must be a real, tappable link.
    assert.ok(mail.html.includes('href="https://atvaziuoja.lt/paskyra"'));
  }
});

test("an unknown language falls back to Lithuanian", () => {
  const mail = proWelcomeEmail({ name: "Ona", locale: "de" }, link);
  assert.match(mail.subject, /Sveiki/);
  assert.match(mail.html, /lang="lt"/);
});

test("a waitlist fixer is not promised jobs", () => {
  const mail = proWelcomeEmail({ name: "Ona", locale: "lt" }, link, {
    waitlist: true,
  });
  assert.match(mail.html, /laukiančiųjų sąrašą/);
  assert.doesNotMatch(mail.html, /komisinio/);
});

test("names and customer text are escaped", () => {
  const welcome = proWelcomeEmail({ name: "<b>X</b> Y", locale: "lt" }, link);
  assert.ok(!welcome.html.includes("<b>X</b>"));
  const offer = proOfferEmail(
    { name: "Jonas", locale: "en" },
    {
      category: "Santechnikas",
      problems: "Varva čiaupas",
      description: "<script>alert(1)</script>",
      area: "Žirmūnai, Vilnius",
      when: "Šiandien",
      urgent: true,
      price: "40–60 €",
    },
    "https://atvaziuoja.lt/p/tok",
  );
  assert.ok(!offer.html.includes("<script>"));
  assert.match(offer.subject, /^Urgent job: Santechnikas/);
  assert.match(offer.html, /would you take this job/);
});

test("login email states how long the link lasts", () => {
  const mail = proLoginEmail({ name: "Jonas", locale: "lt" }, link, 30);
  assert.match(mail.html, /30 minučių/);
});
