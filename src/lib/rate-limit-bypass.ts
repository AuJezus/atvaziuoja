/**
 * Dev/test escape hatch for rate limits.
 *
 * Set `RATE_LIMIT_BYPASS_KEY` in the server env, then in the browser:
 *   localStorage.setItem("atv_rlb", "<same value>")
 *
 * Not documented in the product UI — only useful if you already know the key.
 */

export const RATE_LIMIT_BYPASS_STORAGE_KEY = "atv_rlb";
export const RATE_LIMIT_BYPASS_HEADER = "x-atv-bypass";
export const RATE_LIMIT_BYPASS_COOKIE = "atv_rlb";

function syncBypassCookie(value: string) {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  if (value) {
    // 30 days is enough for a testing session without re-pasting after every
    // tab close. Cleared automatically when localStorage is emptied.
    document.cookie = `${RATE_LIMIT_BYPASS_COOKIE}=${encodeURIComponent(value)}; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax${secure}`;
  } else {
    document.cookie = `${RATE_LIMIT_BYPASS_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  }
}

/**
 * Read the bypass secret from localStorage, mirror it into a cookie (so Server
 * Actions can see it), and return the header to attach to `fetch` calls.
 */
export function prepareRateLimitBypass(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const value =
      localStorage.getItem(RATE_LIMIT_BYPASS_STORAGE_KEY)?.trim() ?? "";
    syncBypassCookie(value);
    if (!value) return {};
    return { [RATE_LIMIT_BYPASS_HEADER]: value };
  } catch {
    return {};
  }
}
