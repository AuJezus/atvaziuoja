/**
 * Which phone numbers a customer may leave, and which of them we text.
 *
 * Lithuanian mobiles are checked strictly, because a typo there loses the
 * customer. Anything else must be a full international number: expats and
 * newcomers often keep the number of the country they came from. Texts from
 * the business SIM only go to Lithuanian numbers, since a text abroad is
 * billed outside the plan; those customers are reached by email, and the
 * fixer still gets the number to call.
 */

function compact(value: string) {
  return value.replace(/[\s\-().]/g, "");
}

// +370 6XX XXXXX, also typed as 370…, 86… or 06…
const LT_MOBILE = /^(?:\+370|370|8|0)6\d{7}$/;
// "+" or "00", a country code that does not start with 0, 8 to 15 digits.
const INTERNATIONAL = /^(?:\+|00)[1-9]\d{7,14}$/;

export function isLithuanianMobile(value: string) {
  return LT_MOBILE.test(compact(value));
}

/** A full number with another country's code. */
export function isForeignPhone(value: string) {
  const text = compact(value);
  if (!INTERNATIONAL.test(text)) return false;
  return !text.replace(/^(?:\+|00)/, "").startsWith("370");
}

export function isAcceptedPhone(value: string) {
  return isLithuanianMobile(value) || isForeignPhone(value);
}
