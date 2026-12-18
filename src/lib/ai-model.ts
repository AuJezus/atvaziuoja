/**
 * The Gemini model behind the request form, admin triage and SMS reading.
 *
 * Google retired gemini-2.5-flash on 1 December 2026 and answers calls to that
 * name with gemini-3.5-flash-lite, so the model is named outright here instead
 * of relying on a redirect that can be switched off. GEMINI_MODEL overrides it
 * without a code change (for example gemini-3.8-flash: stronger, about 2.5x
 * the price).
 */
export const AI_MODEL =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
