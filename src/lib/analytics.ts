import type { PostHog } from "posthog-js";
import { readConsent } from "@/lib/consent";

/**
 * Product analytics (PostHog, EU cloud). Everything is a no-op until
 * NEXT_PUBLIC_POSTHOG_KEY is set, so local dev and previews stay silent.
 *
 * Event names used across the site (keep in sync when adding new ones):
 *   hero_problem_picked    { category, problem }
 *   hero_cta_clicked       { target: "picked" | "other" | "sticky", category?, problem? }
 *   wizard_step_viewed     { step, step_name, category, resumed, went_back }
 *   wizard_step_completed  { step, step_name, category, seconds_on_step, + step details }
 *   wizard_validation_failed { step, step_name, fields, at_submit }  (field names only)
 *   wizard_described       { how: matched|unsure|no_ai, category, problems }  (free-text entry on step 1; never the text)
 *   wizard_address_settled { how: matched|unlisted, category }  (typed address accepted on "Toliau" without a tap)
 *   wizard_back_clicked    { step, step_name }
 *   wizard_interview_answered / wizard_interview_finished { answers }
 *   wizard_ai_unavailable  {}
 *   wizard_photo_added     { photos }
 *   wizard_submit_clicked  { seconds_on_step }
 *   wizard_submit_failed   { reason }
 *   wizard_abandoned       { step, step_name, seconds_on_step }  (tab closed mid-form)
 *   request_submitted      {}   (status page right after a successful submit)
 *   contact_clicked        { method: "phone" | "email" | "whatsapp", page }
 *   pro_signup_started     {}   (first touch of the fixer form)
 *   pro_signup_failed      { reason }
 *   pro_signup_submitted   { trades }
 *   city_waitlist_joined   { city }
 *   consent_choice         { choice }
 *
 * Funnel in PostHog: $pageview → hero_cta_clicked → wizard_step_viewed
 * (step 0..4) → request_submitted. What happened to the request afterwards,
 * and everything fixers do, is recorded on the server: see
 * src/lib/server-analytics.ts.
 *
 * In the fixer dashboard (area: "dashboard") only page views are recorded,
 * always without cookies, clicks or session replay, because those pages show
 * the fixer's own customers.
 */
const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";

type Props = Record<string, string | number | boolean | null | undefined>;

let client: PostHog | null = null;
let loading: Promise<PostHog | null> | null = null;
const queue: Array<[string, Props | undefined]> = [];
const shared: Props = {};

/** Query parameters that can carry personal data and must never be stored. */
const PRIVATE_PARAMS = ["email", "phone", "name", "address"];

/** Status pages carry the customer's private request code in the path. */
const STATUS_PATH = /\/(uzklausa|request|zayavka)\/[^/?#]+/;

/** Offer, document and login links are keys; record ids are noise in reports. */
const TOKEN_PATH = /\/(p|d|paskyra\/prisijungti)\/[^/?#]+/;
const DASHBOARD_ID_PATH =
  /\/paskyra\/(darbai|klientai|dokumentai)\/(?!naujas(?:[/?#]|$))[^/?#]+/;

function scrubUrl(value: unknown): unknown {
  if (typeof value !== "string") return value;
  let result = value
    .replace(STATUS_PATH, "/$1/[code]")
    .replace(TOKEN_PATH, "/$1/[token]")
    .replace(DASHBOARD_ID_PATH, "/paskyra/$1/[id]");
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

/**
 * Lazy-loads the SDK so it never competes with first paint.
 * `minimal` (the fixer dashboard): page views only, never cookies, click
 * capture or session replay, whatever the visitor chose on the public site.
 */
export function loadAnalytics(options?: {
  minimal?: boolean;
}): Promise<PostHog | null> {
  if (!KEY || typeof window === "undefined") return Promise.resolve(null);
  if (loading) return loading;
  const minimal = Boolean(options?.minimal);

  loading = import("posthog-js").then(({ default: posthog }) => {
    const consented = !minimal && readConsent() === "granted";
    posthog.init(KEY, {
      autocapture: !minimal,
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
    posthog.register(shared);
    for (const [name, props] of queue.splice(0)) posthog.capture(name, props);
    return posthog;
  });
  return loading;
}

/**
 * Record a funnel event. Safe to call before the SDK has loaded.
 * `beacon` is for events fired while the page is closing.
 */
export function track(
  name: string,
  props?: Props,
  options?: { beacon?: boolean },
) {
  if (!KEY || typeof window === "undefined") return;
  if (client) {
    client.capture(
      name,
      props,
      options?.beacon ? { transport: "sendBeacon" } : undefined,
    );
    return;
  }
  queue.push([name, props]);
  void loadAnalytics();
}

/** Properties added to every event of this page load. Never personal data. */
export function setSharedProps(props: Props) {
  Object.assign(shared, props);
  client?.register(props);
}
