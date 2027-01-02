import { after } from "next/server";
import type { Pro, Request } from "@/db/schema";
import { isTestPro } from "@/lib/admin-rules";

/**
 * Server-side product analytics (PostHog capture API, EU cloud).
 *
 * The browser events in src/lib/analytics.ts say what a visitor did on a page;
 * these say what actually happened in the database, so they cannot be lost to
 * an ad blocker or a closed tab. Nothing personal is sent: no names, phones,
 * emails, addresses or free text — only ids, categories and counts.
 *
 * Who the event belongs to (PostHog distinct id):
 *   request:<id>  a customer request, from creation to completion
 *   pro:<id>      a signed-up fixer (dashboard and job offers)
 *   lead:<id>     a fixer we texted who has not signed up
 *
 * Events (keep in sync when adding new ones):
 *   request_created         { problems, urgency, locale, medium, campaign, landing_path,
 *                             has_photos, ai_done, ai_answers, price_from, price_to }
 *   request_status_changed  { status, from, by: "admin" | "customer", abandoned? }
 *   visit_confirmed         { with_signed_up_fixer, hours_since_created }
 *   offer_sent              { channel: "email" | "sms" | "email+sms", delivered, request_id, category }
 *   offer_reminded          { request_id }
 *   offer_viewed            { kind: "pro" | "lead", status, request_id }  (bots skipped)
 *   offer_answered          { kind, answer: "accepted" | "declined" | "stop",
 *                             request_id, minutes_to_answer }
 *   pro_signed_up           { kind: "new" | "updated" | "from_sms_offer" |
 *                             "from_sms_invite", trades, areas }
 *   invite_sent             { channel }
 *   invite_viewed           { status }  (bots skipped)
 *   invite_answered         { answer: "joined" | "stop" }
 *   pro_status_changed      { status, from }
 *   pro_login_link_requested / pro_logged_in / pro_logged_out {}
 *   pro_job_saved           { new, scheduled, has_price, has_client }
 *   pro_job_completed       { from_request, has_price }
 *   pro_job_status_set      { status }
 *   pro_work_hours_saved    { first_time, days }
 *   pro_block_added / pro_block_deleted / pro_client_saved {}
 *   pro_seller_saved        { first_time }
 *   pro_document_created    { kind, lines, from_job, from_quote }
 *   pro_document_paid       { kind, method }
 *   pro_document_unpaid / pro_document_voided { kind }
 *   quote_accepted          {}  (the fixer's customer agreed on the public quote page)
 *   pro_journal_entry_added { type, has_photo } / pro_journal_entry_deleted {}
 *   pro_expense_method_set  { method }
 *   pro_journal_exported    { rows }
 *
 * Every request event also carries request_id, category, city and source;
 * every fixer event carries pro_id, is_test, pro_status and pro_trades.
 */
const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";

type Value = string | number | boolean | null | undefined | string[];
type Props = Record<string, Value>;

async function send(distinctId: string, event: string, properties: Props) {
  try {
    await fetch(`${HOST}/i/v0/e/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: KEY,
        event,
        distinct_id: distinctId,
        timestamp: new Date().toISOString(),
        properties: { ...properties, $lib: "atvaziuoja-server" },
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch (error) {
    // Analytics must never break or slow down the thing being measured.
    console.error(`analytics: ${event} not sent`, error);
  }
}

/**
 * Record a server-side event. Sent after the response, so the caller is never
 * slowed down; safe to call right before a redirect().
 */
export function serverTrack(
  distinctId: string,
  event: string,
  props: Props = {},
) {
  if (!KEY) return;
  const stamped = { ...props };
  try {
    after(() => send(distinctId, event, stamped));
  } catch {
    // Outside a request (a script or a test): send without waiting.
    void send(distinctId, event, stamped);
  }
}

/**
 * An event by a signed-up fixer. Our own test fixers are marked is_test so
 * they can be filtered out of the numbers.
 */
export function trackPro(
  pro: Pick<Pro, "id" | "name" | "status" | "trades" | "locale">,
  event: string,
  props: Props = {},
) {
  serverTrack(`pro:${pro.id}`, event, {
    ...props,
    actor: "pro",
    pro_id: pro.id,
    is_test: isTestPro(pro),
    pro_status: pro.status,
    pro_trades: pro.trades,
    pro_locale: pro.locale,
  });
}

/** An event in the life of a customer request. No person profile is kept. */
export function trackRequest(
  request: Pick<Request, "id" | "category" | "city" | "source">,
  event: string,
  props: Props = {},
) {
  serverTrack(`request:${request.id}`, event, {
    ...props,
    actor: "request",
    request_id: request.id,
    category: request.category,
    city: request.city,
    source: request.source ?? "unknown",
    $process_person_profile: false,
  });
}

/** An event by a fixer who was texted a job but has not signed up. */
export function trackLead(leadId: string, event: string, props: Props = {}) {
  serverTrack(`lead:${leadId}`, event, {
    ...props,
    actor: "lead",
    $process_person_profile: false,
  });
}
