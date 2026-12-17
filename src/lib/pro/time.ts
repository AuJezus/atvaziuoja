/**
 * The dashboard always shows Vilnius wall-clock time, whatever the server's
 * or the phone's timezone is. Timestamps are stored as UTC milliseconds.
 */
export const PRO_TZ = "Europe/Vilnius";

const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: PRO_TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function wallParts(ms: number) {
  const out: Record<string, number> = {};
  for (const part of partsFormat.formatToParts(new Date(ms))) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return out as {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
  };
}

function offsetMs(ms: number) {
  const p = wallParts(ms);
  const asUtc = Date.UTC(
    p.year,
    p.month - 1,
    p.day,
    p.hour,
    p.minute,
    p.second,
  );
  return asUtc - Math.floor(ms / 1000) * 1000;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isDayKey(value: unknown): value is string {
  return typeof value === "string" && DAY_RE.test(value);
}

export function isTimeValue(value: unknown): value is string {
  return typeof value === "string" && TIME_RE.test(value);
}

/** "2026-12-14" + "14:30" in Vilnius → UTC milliseconds. */
export function vilniusToMs(day: string, time: string) {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let result = guess - offsetMs(guess);
  // Around a DST switch the offset at the guess and at the result can differ.
  const second = offsetMs(result);
  if (guess - second !== result) result = guess - second;
  return result;
}

export function dayKey(ms: number) {
  const p = wallParts(ms);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function timeValue(ms: number) {
  const p = wallParts(ms);
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

export function addDays(day: string, amount: number) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + amount)).toISOString().slice(0, 10);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function weekday(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
}

export function weekStart(day: string) {
  return addDays(day, 1 - weekday(day));
}

export function monthKey(ms: number) {
  return dayKey(ms).slice(0, 7);
}

/** First instant of a "YYYY-MM" month in Vilnius, plus `shift` months. */
export function monthStartMs(month: string, shift = 0) {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + shift, 1));
  return vilniusToMs(date.toISOString().slice(0, 10), "00:00");
}

export function shiftMonth(month: string, shift: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + shift, 1)).toISOString().slice(0, 7);
}

const noonOf = (day: string) => vilniusToMs(day, "12:00");

const longDay = new Intl.DateTimeFormat("lt-LT", {
  timeZone: PRO_TZ,
  weekday: "long",
  month: "long",
  day: "numeric",
});
const shortDay = new Intl.DateTimeFormat("lt-LT", {
  timeZone: PRO_TZ,
  month: "long",
  day: "numeric",
});
const monthName = new Intl.DateTimeFormat("lt-LT", {
  timeZone: PRO_TZ,
  month: "long",
});

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

/** "Pirmadienis, gruodžio 14 d." */
export function formatLongDay(day: string) {
  return capitalize(longDay.format(noonOf(day)));
}

/** "gruodžio 14 d." style short date. */
export function formatShortDay(day: string) {
  return shortDay.format(noonOf(day));
}

/** Nominative month name for a "YYYY-MM" key: "gruodis". */
export function formatMonth(month: string) {
  return monthName.format(noonOf(`${month}-15`));
}

/** Three-letter labels; "rugpjūtis" and "rugsėjis" need distinct ones. */
const MONTH_SHORT = [
  "Sau",
  "Vas",
  "Kov",
  "Bal",
  "Geg",
  "Bir",
  "Lie",
  "Rgp",
  "Rgs",
  "Spa",
  "Lap",
  "Gru",
] as const;
/** Accusative, for "lapkritį uždirbta …". */
const MONTH_IN = [
  "sausį",
  "vasarį",
  "kovą",
  "balandį",
  "gegužę",
  "birželį",
  "liepą",
  "rugpjūtį",
  "rugsėjį",
  "spalį",
  "lapkritį",
  "gruodį",
] as const;

const monthIndex = (month: string) => Number(month.slice(5, 7)) - 1;

export function formatMonthShort(month: string) {
  return MONTH_SHORT[monthIndex(month)];
}

export function formatMonthIn(month: string) {
  return MONTH_IN[monthIndex(month)];
}

export const WEEKDAY_SHORT = [
  "Pr",
  "An",
  "Tr",
  "Kt",
  "Pn",
  "Št",
  "Sk",
] as const;
export const WEEKDAY_LONG = [
  "Pirmadienis",
  "Antradienis",
  "Trečiadienis",
  "Ketvirtadienis",
  "Penktadienis",
  "Šeštadienis",
  "Sekmadienis",
] as const;

/** "Šiandien 14:00", "Rytoj 09:30" or "gruodžio 18 d. 10:00". */
export function formatWhen(ms: number, nowMs = Date.now()) {
  const day = dayKey(ms);
  const today = dayKey(nowMs);
  const time = timeValue(ms);
  if (day === today) return `Šiandien ${time}`;
  if (day === addDays(today, 1)) return `Rytoj ${time}`;
  if (day === addDays(today, -1)) return `Vakar ${time}`;
  return `${formatShortDay(day)} ${time}`;
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min.`;
  if (!rest) return `${hours} val.`;
  return `${hours} val. ${rest} min.`;
}

const euro = new Intl.NumberFormat("lt-LT", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function formatEuro(amount: number) {
  return euro.format(Math.round(amount * 100) / 100);
}

/**
 * The request's "now" for server components. Pages are rendered per request,
 * so reading the clock here is intended; keeping it in one helper also keeps
 * the React purity lint quiet about server-only code.
 */
export function serverNow() {
  return Date.now();
}

/** Today in Vilnius as a day key. */
export function todayKey() {
  return dayKey(Date.now());
}
