/** E.164, e.g. +37061234567: what the SMS gateway and Twilio expect. */
export function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  // "00" is how a "+" is dialled from a landline: 0048… is +48…
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  if (digits.startsWith("8") && digits.length === 9) {
    return `+370${digits.slice(1)}`;
  }
  if (digits.startsWith("0") && digits.length === 9) {
    return `+370${digits.slice(1)}`;
  }
  return `+${digits}`;
}

type Env = Record<string, string | undefined>;

/** SMS_ABROAD=1 lets texts leave Lithuania (billed outside the SIM's plan). */
export function textsAbroadAllowed(env: Env = process.env) {
  return env.SMS_ABROAD?.trim() === "1";
}

/** Whether a text to this (normalised) number may be sent at all. */
export function canText(destination: string, env: Env = process.env) {
  return destination.startsWith("+370") || textsAbroadAllowed(env);
}
