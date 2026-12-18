import assert from "node:assert/strict";
import { test } from "node:test";
import {
  proJobConfirmedEmail,
  proLoginEmail,
  proOfferEmail,
  proWelcomeEmail,
} from "./emails";

const link = "https://atvaziuoja.lt/paskyra/prisijungti/abc";

/** How text that a mail app must not translate is marked. */
const keep = (text: string) =>
  `<span translate="no" class="notranslate">${text}</span>`;

/** The email with every do-not-translate part and every tag taken out. */
function translatable(html: string) {
  return html
    .replace(/<span translate="no" class="notranslate">.*?<\/span>/g, "")
    .replace(/<[^>]*class="notranslate"[^>]*>[^<]*/g, "")
    .replace(/<[^>]+>/g, " ");
}

test("welcome email follows the fixer's language", () => {
  const lt = proWelcomeEmail({ name: "Jonas Jonaitis", locale: "lt" }, link);
  const ru = proWelcomeEmail({ name: "Иван Петров", locale: "ru" }, link);
  const en = proWelcomeEmail({ name: "John Smith", locale: "en" }, link);
  assert.match(lt.subject, /Sveiki/);
  assert.ok(lt.html.includes(`Sveiki, ${keep("Jonas")}<`));
  assert.ok(ru.html.includes(`Здравствуйте, ${keep("Иван")}<`));
  assert.ok(en.html.includes(`Welcome, ${keep("John")}<`));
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

test("a mail app's translator cannot reach the brand or a name", () => {
  const job = {
    category: "Santechnikas",
    problems: "Varva čiaupas",
    description: null,
    area: "Žirmūnai, Vilnius",
    when: "Šiandien",
    urgent: false,
    price: null,
  };
  for (const locale of ["lt", "en", "ru"]) {
    const pro = { name: "Julija Petraitė", locale };
    const mails = [
      proWelcomeEmail(pro, link),
      proLoginEmail(pro, link, 30),
      proOfferEmail(pro, job, link),
      proJobConfirmedEmail(
        pro,
        { code: "AB12", category: "Santechnikas", when: "rytoj" },
        link,
      ),
    ];
    for (const mail of mails) {
      // The subject cannot be marked, so the brand stays out of it.
      assert.doesNotMatch(mail.subject, /atva[zž]iuoja/i);
      assert.doesNotMatch(translatable(mail.html), /atva[zž]iuoja|Julija/i);
      // The header wordmark is a picture, which nothing can translate.
      assert.match(
        mail.html,
        /<img src="https:\/\/atvaziuoja\.lt\/brand\/atvaziuoja-email-logo\.png"[^>]* alt="Atvažiuoja\.lt"/,
      );
      // Markup never leaks into the hidden preview line as text.
      assert.doesNotMatch(mail.html, /&lt;span/);
    }
  }
});
