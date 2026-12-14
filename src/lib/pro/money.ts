import type { ProDocumentLine } from "@/db/schema";

/** Money maths in whole cents, so 0.1 + 0.2 never shows up on an invoice. */
export const toCents = (amount: number) => Math.round(amount * 100);
export const fromCents = (cents: number) => cents / 100;

export function lineTotal(line: Pick<ProDocumentLine, "qty" | "price">) {
  return fromCents(Math.round(line.qty * line.price * 100));
}

export function sumLines(lines: Pick<ProDocumentLine, "qty" | "price">[]) {
  return fromCents(
    lines.reduce((sum, line) => sum + toCents(lineTotal(line)), 0),
  );
}

/**
 * Cash totals are rounded to the nearest 5 cents (Lithuania, since
 * 2025-05-01); card and transfer payments are not rounded.
 */
export function roundCash(amount: number) {
  return fromCents(Math.round(toCents(amount) / 5) * 5);
}

const money = new Intl.NumberFormat("lt-LT", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Always two decimals, as documents need: "65,00 €". */
export function formatMoney(amount: number) {
  return money.format(fromCents(toCents(amount)));
}

const qtyFormat = new Intl.NumberFormat("lt-LT", { maximumFractionDigits: 3 });
export const formatQty = (qty: number) => qtyFormat.format(qty);

const ONES = [
  "",
  "vienas",
  "du",
  "trys",
  "keturi",
  "penki",
  "šeši",
  "septyni",
  "aštuoni",
  "devyni",
];
const TEENS = [
  "dešimt",
  "vienuolika",
  "dvylika",
  "trylika",
  "keturiolika",
  "penkiolika",
  "šešiolika",
  "septyniolika",
  "aštuoniolika",
  "devyniolika",
];
const TENS = [
  "",
  "",
  "dvidešimt",
  "trisdešimt",
  "keturiasdešimt",
  "penkiasdešimt",
  "šešiasdešimt",
  "septyniasdešimt",
  "aštuoniasdešimt",
  "devyniasdešimt",
];

/** Lithuanian noun form after a number: 1 euras, 2 eurai, 10 eurų. */
function form(n: number, [one, few, many]: [string, string, string]) {
  const tens = n % 100;
  const ones = n % 10;
  if (ones === 0 || (tens >= 10 && tens <= 20)) return many;
  return ones === 1 ? one : few;
}

function below1000(n: number) {
  const words: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds) {
    words.push(ONES[hundreds], hundreds === 1 ? "šimtas" : "šimtai");
  }
  if (rest >= 10 && rest < 20) {
    words.push(TEENS[rest - 10]);
  } else {
    if (rest >= 20) words.push(TENS[Math.floor(rest / 10)]);
    if (rest % 10) words.push(ONES[rest % 10]);
  }
  return words;
}

/** "Suma žodžiu": 120.5 → "Vienas šimtas dvidešimt eurų 50 ct". */
export function euroWords(amount: number) {
  const cents = toCents(Math.abs(amount));
  const euros = Math.floor(cents / 100);
  const words: string[] = [];
  if (euros > 999_999) {
    words.push(String(euros));
  } else if (euros === 0) {
    words.push("nulis");
  } else {
    const thousands = Math.floor(euros / 1000);
    if (thousands) {
      words.push(
        ...below1000(thousands),
        form(thousands, ["tūkstantis", "tūkstančiai", "tūkstančių"]),
      );
    }
    words.push(...below1000(euros % 1000));
  }
  words.push(form(euros, ["euras", "eurai", "eurų"]));
  const text = `${words.join(" ")} ${String(cents % 100).padStart(2, "0")} ct`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
