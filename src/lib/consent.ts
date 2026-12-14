/**
 * Visitor's cookie choice. Stored in localStorage (not a cookie) so the choice
 * itself never travels to the server.
 *
 * - "granted": analytics may use cookies and session replay, Google Ads may
 *   set its advertising cookies.
 * - "denied" / no choice yet: analytics runs cookieless (nothing stored on the
 *   device) and Google Ads stays in consent-mode "denied" (no cookies).
 */
export type ConsentChoice = "granted" | "denied";

export const CONSENT_STORAGE_KEY = "atv_consent";
export const CONSENT_EVENT = "atv:consent";
export const CONSENT_OPEN_EVENT = "atv:consent-open";

export function readConsent(): ConsentChoice | null {
  try {
    const value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

export function writeConsent(choice: ConsentChoice) {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Storage blocked (private mode): the choice lasts for this page only.
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: choice }));
}

/** Re-open the banner, e.g. from the footer "cookie settings" link. */
export function openConsentBanner() {
  window.dispatchEvent(new Event(CONSENT_OPEN_EVENT));
}
