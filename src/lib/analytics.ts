import type { PostHog } from "posthog-js";
import { readConsent } from "@/lib/consent";

/**
 * Product analytics (PostHog, EU cloud). Everything is a no-op until
 * NEXT_PUBLIC_POSTHOG_KEY is set, so local dev and previews stay silent.
 *
 * Event names used across the site (keep in sync when adding new ones):
 *   hero_problem_picked    { category, problem }
 *   hero_cta_clicked       { target: "picked" | "other" | "sticky", category?, problem? }
 *   wizard_step_viewed     { step, step_name, category }
 *   wizard_step_completed  { step, step_name, category }
 *   request_submitted      {}   (status page right after a successful submit)
 *   pro_signup_submitted   { trades }
 *   consent_choice         { choice }
 *
 * Funnel in PostHog: $pageview → hero_cta_clicked → wizard_step_viewed
 * (step 0..4) → request_submitted.
 */
const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";

type Props = Record<string, string | number | boolean | null | undefined>;

let client: PostHog | null = null;
let loading: Promise<PostHog | null> | null = null;
const queue: Array<[string, Props | undefined]> = [];

/** Query parameters that can carry personal data and must never be stored. */
const PRIVATE_PARAMS = ["email", "phone", "name", "address"];

/** Status pages carry the customer's private request code in the path. */
const STATUS_PATH = /\/(uzklausa|request|zayavka)\/[^/?#]+/;

function scrubUrl(value: unknown): unknown {
  if (typeof value !== "string") return value;
  let result = value.replace(STATUS_PATH, "/$1/[code]");
  const queryStart = result.indexOf("?");
  if (queryStart === -1) return result;
  const hashStart = result.indexOf("#", queryStart);
  const query = result.slice(
    queryStart + 1,
    hashStart === -1 ? undefined : hashStart,
  );
  const params = new URLSearchParams(query);
  for (const param of PRIVATE_PARAMS) params.delete(param);
  const rest = params.toString();
  result =
    result.slice(0, queryStart) +
    (rest ? `?${rest}` : "") +
    (hashStart === -1 ? "" : result.slice(hashStart));
  return result;
}

export function analyticsEnabled() {
  return Boolean(KEY);
}

/** Lazy-loads the SDK so it never competes with first paint. */
export function loadAnalytics(): Promise<PostHog | null> {
  if (!KEY || typeof window === "undefined") return Promise.resolve(null);
  if (loading) return loading;

  loading = import("posthog-js").then(({ default: posthog }) => {
    const consented = readConsent() === "granted";
    posthog.init(KEY, {
      api_host: HOST,
      ui_host: "https://eu.posthog.com",
      defaults: "2025-05-24",
      // Without consent nothing is written to the device: PostHog derives a
      // daily rotating, non-reversible visitor hash on its servers instead.
      cookieless_mode: consented ? undefined : "always",
      person_profiles: "identified_only",
      disable_session_recording: !consented,
      session_recording: { maskAllInputs: true },
      before_send: (event) => {
        if (!event) return event;
        const props = event.properties;
        for (const key of [
          "$current_url",
          "$referrer",
          "$initial_current_url",
          "$session_entry_url",
          "$prev_pageview_url",
          "$pathname",
          "$prev_pageview_pathname",
          "$entry_pathname",
          "$session_entry_pathname",
        ]) {
          if (key in props) props[key] = scrubUrl(props[key]);
        }
        return event;
      },
    });
    client = posthog;
    for (const [name, props] of queue.splice(0)) posthog.capture(name, props);
    return posthog;
  });
  return loading;
}

/** Record a funnel event. Safe to call before the SDK has loaded. */
export function track(name: string, props?: Props) {
  if (!KEY || typeof window === "undefined") return;
  if (client) {
    client.capture(name, props);
    return;
  }
  queue.push([name, props]);
  void loadAnalytics();
}
