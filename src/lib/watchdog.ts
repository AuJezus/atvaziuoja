import { and, eq, gte, inArray, like, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  fixerLeads,
  leadOffers,
  opsMarks,
  proOffers,
  pros,
  requests,
  type Request,
} from "@/db/schema";
import { getCategory } from "@/config/catalog";
import { getAppUrl } from "@/lib/app-url";
import {
  adminLink,
  normalizePhone,
  resendFailedSms,
  sendOpsAlert,
} from "@/lib/notifications";
import { claimMark, clearMark, getMark, ONCE } from "@/lib/ops-marks";
import {
  neverLeftPhone,
  offerRequestToLeads,
  retryFailedLeadOffers,
  vilniusHour,
  withinSmsHours,
} from "@/lib/pro/lead-offers";
import {
  offerRequestToPros,
  offerView,
  remindUnansweredOffers,
} from "@/lib/pro/offers";
import { isDayKey, isTimeValue, vilniusToMs } from "@/lib/pro/time";
import {
  ensureEventWebhooks,
  gatewayReport,
  smsGatewayConfig,
  type GatewayReport,
} from "@/lib/sms-gateway";
import { textsPaused, textsPauseState } from "@/lib/sms-pause";
import { sentTextsByGatewayId } from "@/lib/sms-history";

/**
 * The watchdog: a check that runs every few minutes (see /api/tick) and
 * keeps the request -> offer -> accept -> confirm flow moving without a
 * person watching it. It tells ops on Telegram when the business phone goes
 * quiet, when a text was not sent, when a job is close to its date with no
 * fixer, and it sends a request to the next fixers when nobody said yes.
 * Every alert goes out once (see ops-marks), never on every run.
 */

const MIN = 60_000;
const HOUR = 60 * MIN;

function envInt(name: string, fallback: number) {
  const raw = process.env[name]?.trim();
  const value = Number(raw);
  return raw && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : fallback;
}

/** Extra rounds of texts after the first one. 0 switches the fallback off. */
export const fallbackWaves = () => envInt("LEAD_SMS_FALLBACK_WAVES", 2);
/** How many more leads each extra round texts. */
export const fallbackSize = () => envInt("LEAD_SMS_FALLBACK", 5);

/** The phone pulls its queue every 15 minutes; three misses mean trouble. */
export const phoneOfflineMs = () =>
  Math.max(5, envInt("WATCHDOG_PHONE_OFFLINE_MIN", 45)) * MIN;
/** While the phone stays offline, ops are reminded this often. */
const PHONE_ALERT_EVERY_MS = 3 * HOUR;
/** The watchdog sends a first round only when the request itself did not. */
const FIRST_ROUND_AFTER_MS = 15 * MIN;
/** A request older than this no longer gets new rounds (as in lead-offers). */
const REQUEST_FRESH_MS = 48 * HOUR;
/** Requests older than this are left to the abandoned-request cleanup. */
const WATCH_DAYS = 14;

/** Ops are not woken up: alerts that can wait go out 08:00-21:00 Vilnius. */
export function withinAlertHours(now: number) {
  const hour = vilniusHour(now);
  return hour >= 8 && hour < 21;
}

/* ------------------------------------------------------------------ */
/* Pure decisions                                                      */
/* ------------------------------------------------------------------ */

type Visit = Pick<Request, "preferredDate" | "timeFrom" | "timeTo">;

/** When the customer's wished visit starts, or null when no day was given. */
export function visitStartMs(request: Visit) {
  if (!isDayKey(request.preferredDate)) return null;
  return vilniusToMs(
    request.preferredDate,
    isTimeValue(request.timeFrom) ? request.timeFrom : "08:00",
  );
}

/** When the wished visit time is over; the end of the working day if open. */
export function visitEndMs(request: Visit) {
  if (!isDayKey(request.preferredDate)) return null;
  return vilniusToMs(
    request.preferredDate,
    isTimeValue(request.timeTo) ? request.timeTo : "18:00",
  );
}

/** What the database says about a request's search for a fixer. */
export type SearchFacts = {
  /** Fixers who were told about the job (signed-up and leads). */
  told: number;
  /** Fixers who said yes and whom the customer has not turned down. */
  yes: number;
  /** When the first fixer was told; null when nobody was yet. */
  firstToldAt: number | null;
  /** When the last fallback round went out; null before the first. */
  lastWaveAt: number | null;
  /** Fallback rounds sent so far. */
  waves: number;
  /** Since when the customer has an offer they have not answered. */
  customerWaitingSince: number | null;
};

type Watched = Pick<
  Request,
  | "status"
  | "urgency"
  | "createdAt"
  | "preferredDate"
  | "timeFrom"
  | "timeTo"
  | "aiTriage"
>;

function isUrgent(request: Watched) {
  return (
    request.urgency === "skubu" ||
    request.urgency === "siandien" ||
    request.aiTriage?.priority === "urgent"
  );
}

/** How long fixers get to answer before the next round goes out. */
export function waveWaitMs(request: Watched) {
  return isUrgent(request) ? 1 * HOUR : 2 * HOUR;
}

export type WaveStep = "first" | "next" | "exhausted" | null;

/**
 * What the fallback should do for a request right now: send the first round
 * (it never went out: night, phone down), send the next one because nobody
 * said yes in time, report that every round is used up, or nothing.
 */
export function waveStep(
  request: Watched,
  facts: SearchFacts,
  now: number,
  maxWaves: number,
): WaveStep {
  if (request.status !== "new" && request.status !== "reviewing") return null;
  if (request.aiTriage?.spamLikely) return null;
  if (facts.yes > 0) return null;
  if (now - request.createdAt.getTime() > REQUEST_FRESH_MS) return null;
  const end = visitEndMs(request);
  if (end !== null && end <= now) return null;
  if (facts.firstToldAt === null) {
    // A fresh request is still being read and sent out by the request
    // itself; stepping in early would text a second set of fixers.
    return now - request.createdAt.getTime() >= FIRST_ROUND_AFTER_MS &&
      withinSmsHours(now)
      ? "first"
      : null;
  }
  const last = Math.max(facts.lastWaveAt ?? 0, facts.firstToldAt);
  if (now - last < waveWaitMs(request)) return null;
  if (facts.waves >= maxWaves) return "exhausted";
  return withinSmsHours(now) ? "next" : null;
}

export type JobAlert = "soon" | "missed" | "urgent" | "offer-wait";

/**
 * Which warnings about an open request are due. Each kind is sent once per
 * request, so this may keep answering the same thing.
 */
export function jobAlerts(
  request: Watched,
  facts: SearchFacts,
  now: number,
): JobAlert[] {
  if (request.status !== "new" && request.status !== "reviewing") return [];
  if (request.aiTriage?.spamLikely) return [];
  const due: JobAlert[] = [];
  const age = now - request.createdAt.getTime();
  const start = visitStartMs(request);
  const end = visitEndMs(request);
  if (end !== null && end <= now) {
    // Long past: that is for the abandoned-request cleanup, not an alarm.
    if (now - end < 3 * 24 * HOUR) due.push("missed");
  } else if (facts.yes === 0) {
    const startsIn = start === null ? Infinity : Math.max(0, start - now);
    // The flow gets some time first: a same-day request is not "late" at once.
    if (
      startsIn < 24 * HOUR &&
      age >= (startsIn < 3 * HOUR ? 45 * MIN : 2 * HOUR)
    ) {
      due.push("soon");
    } else if (isUrgent(request) && age >= 2 * HOUR) {
      due.push("urgent");
    }
  }
  if (
    facts.customerWaitingSince !== null &&
    now - facts.customerWaitingSince >= 6 * HOUR &&
    (end === null || end > now)
  ) {
    due.push("offer-wait");
  }
  return due;
}

/* ------------------------------------------------------------------ */
/* Reading the database                                                */
/* ------------------------------------------------------------------ */

async function openRequests(now: number) {
  return db
    .select()
    .from(requests)
    .where(
      and(
        inArray(requests.status, ["new", "reviewing"]),
        gte(requests.createdAt, new Date(now - WATCH_DAYS * 24 * HOUR)),
      ),
    );
}

export async function searchFacts(request: Request): Promise<SearchFacts> {
  const [proRows, leadRows, wave] = await Promise.all([
    db.select().from(proOffers).where(eq(proOffers.requestId, request.id)),
    db.select().from(leadOffers).where(eq(leadOffers.requestId, request.id)),
    getMark(`wave:${request.id}`),
  ]);
  const times = [...proRows, ...leadRows].map((row) => row.createdAt.getTime());
  const waiting = proRows
    .filter(
      (row) =>
        row.status === "accepted" && row.customerSentAt && !row.customerAnswer,
    )
    .map((row) => row.customerSentAt!.getTime());
  return {
    told: times.length,
    yes: proRows.filter(
      (row) => row.status === "accepted" && row.customerAnswer !== "declined",
    ).length,
    firstToldAt: times.length ? Math.min(...times) : null,
    lastWaveAt: wave ? wave.at.getTime() : null,
    waves: wave?.count ?? 0,
    customerWaitingSince: waiting.length ? Math.min(...waiting) : null,
  };
}

function label(request: Request) {
  const category = getCategory(request.category)?.label ?? request.category;
  return `${request.publicCode} (${category})`;
}

const requestButton = (request: Request) => [
  { text: "📋 Užklausa", url: adminLink(`/${request.id}`) },
];

/* ------------------------------------------------------------------ */
/* Fallback rounds                                                     */
/* ------------------------------------------------------------------ */

async function sendRound(request: Request, now: number, limit?: number) {
  let sent = 0;
  try {
    sent += (await offerRequestToPros(request)).length;
  } catch (error) {
    console.error("[watchdog] offerRequestToPros failed", error);
  }
  sent += await offerRequestToLeads(request, now, {
    ...(limit === undefined ? {} : { limit, quiet: true }),
  });
  return sent;
}

/**
 * Moves every open request's search along: the first round when it never
 * went out, the next fixers when nobody said yes in time, and a call for a
 * person when the automatic rounds are used up.
 */
export async function sendFallbackRounds(now = Date.now()) {
  const maxWaves = fallbackWaves();
  const done = { first: 0, next: 0, exhausted: 0 };
  // With texts paused only signed-up fixers hear of a job (by email), and
  // the call for a person says why nobody else was written to.
  const paused = (await textsPaused())
    ? " SMS siuntimas sustabdytas, todėl SMS pasiūlymai meistrams neišėjo."
    : "";
  for (const request of await openRequests(now)) {
    const facts = await searchFacts(request);
    const step = waveStep(request, facts, now, maxWaves);
    if (step === "first") {
      // Two runs at the same moment would each pick their own set of leads.
      if (!(await claimMark(`first:${request.id}`, 30 * MIN, now))) continue;
      const sent = await sendRound(request, now);
      if (sent > 0) done.first += 1;
      // Nobody to write to at all: a person has to find the fixer.
      if (
        sent === 0 &&
        now - request.createdAt.getTime() >= 30 * MIN &&
        (await claimMark(`wave-out:${request.id}`, ONCE, now))
      ) {
        await sendOpsAlert(
          `🆘 ${label(request)}: nėra nė vieno tinkamo meistro, kuriam būtų galima išsiųsti pasiūlymą. Ieškokite meistro ranka.${paused}`,
          requestButton(request),
        );
        done.exhausted += 1;
      }
    } else if (step === "next") {
      // One run sends the round, even when two start at the same moment.
      if (!(await claimMark(`wave:${request.id}`, waveWaitMs(request), now))) {
        continue;
      }
      const sent = await sendRound(request, now, fallbackSize());
      if (sent > 0) {
        done.next += 1;
        await sendOpsAlert(
          `🔁 ${label(request)}: per ${Math.round(waveWaitMs(request) / HOUR)} val. niekas nesutiko, pasiūlymas išsiųstas dar ${sent} meistrams (${facts.waves + 2} ratas).`,
        );
      } else if (await claimMark(`wave-out:${request.id}`, ONCE, now)) {
        await sendOpsAlert(
          `🆘 ${label(request)}: parašyta ${facts.told} meistrų, niekas nesutiko, o daugiau tinkamų nebėra. Ieškokite meistro ranka arba perspėkite klientą.${paused}`,
          requestButton(request),
        );
        done.exhausted += 1;
      }
    } else if (step === "exhausted" && withinAlertHours(now)) {
      if (await claimMark(`wave-out:${request.id}`, ONCE, now)) {
        await sendOpsAlert(
          `🆘 ${label(request)}: parašyta ${facts.told} meistrų per ${facts.waves + 1} ratus, niekas nesutiko. Automatinių bandymų nebeliko: ieškokite meistro ranka arba perspėkite klientą.`,
          requestButton(request),
        );
        done.exhausted += 1;
      }
    }
  }
  return done;
}

/* ------------------------------------------------------------------ */
/* Jobs close to their date                                            */
/* ------------------------------------------------------------------ */

function jobAlertText(
  kind: JobAlert,
  request: Request,
  facts: SearchFacts,
  now: number,
) {
  const when = offerView(request).when;
  const contact = `${request.name}, ${request.phone}`;
  const hours = Math.max(
    1,
    Math.round((now - request.createdAt.getTime()) / HOUR),
  );
  switch (kind) {
    case "soon":
      return `⏰ ${label(request)}: vizitas ${when}, o meistro dar nėra (parašyta ${facts.told}, sutiko 0). Raskite meistrą ranka arba perspėkite klientą: ${contact}.`;
    case "missed":
      return `🚨 ${label(request)}: kliento pageidautas laikas (${when}) atėjo, o vizitas nepatvirtintas${facts.yes > 0 ? " (meistras siūlėsi, klientas neatsakė)" : ""}. Susisiekite su klientu: ${contact}.`;
    case "urgent":
      return `🔴 ${label(request)}: skubi užklausa laukia ${hours} val., nė vienas meistras nesutiko (parašyta ${facts.told}). Klientas: ${contact}.`;
    case "offer-wait":
      return `⌛ ${label(request)}: klientas ${Math.round((now - (facts.customerWaitingSince ?? now)) / HOUR)} val. neatsako į meistro pasiūlymą. Paskambinkite: ${contact}.`;
  }
}

/** Warns ops about open requests that are running out of time. */
export async function checkJobs(now = Date.now()) {
  if (!withinAlertHours(now)) return 0;
  let sent = 0;
  for (const request of await openRequests(now)) {
    const facts = await searchFacts(request);
    for (const kind of jobAlerts(request, facts, now)) {
      if (!(await claimMark(`job-${kind}:${request.id}`, ONCE, now))) continue;
      await sendOpsAlert(
        jobAlertText(kind, request, facts, now),
        requestButton(request),
      );
      sent += 1;
    }
  }
  return sent;
}

/* ------------------------------------------------------------------ */
/* The phone and its texts                                             */
/* ------------------------------------------------------------------ */

/** Tells ops once when the phone stops talking, and once when it is back. */
export async function checkPhone(report: GatewayReport, now = Date.now()) {
  const ping = await getMark("phone-ping");
  const seen = Math.max(
    report.phoneLastSeen?.getTime() ?? 0,
    ping?.at.getTime() ?? 0,
  );
  if (!seen) return "unknown";
  const silentMs = now - seen;
  if (silentMs <= phoneOfflineMs()) {
    if (await clearMark("phone-offline")) {
      await sendOpsAlert("✅ Telefonas vėl prisijungęs, SMS siunčiamos.");
    }
    return "online";
  }
  if (!withinAlertHours(now)) return "offline";
  if (await claimMark("phone-offline", PHONE_ALERT_EVERY_MS, now)) {
    const waiting = report.counts.Pending ?? 0;
    const silent =
      silentMs < 2 * HOUR
        ? `${Math.round(silentMs / MIN)} min.`
        : `${Math.round(silentMs / HOUR)} val.`;
    await sendOpsAlert(
      [
        `📵 Verslo telefonas nesijungia jau ${silent}`,
        waiting > 0
          ? `Laukia ${waiting} neišsiųstų SMS, o meistrų atsakymai svetainės nepasiekia.`
          : "SMS neišeina, o meistrų atsakymai svetainės nepasiekia.",
        "Ką daryti: atidarykite „SMS Gateway“ programėlę telefone, patikrinkite internetą ir ar telefonas kraunasi. Programėlės baterijos nustatymas turi būti „Unrestricted“.",
      ].join("\n"),
    );
  }
  return "offline";
}

type Failure = { id: string; phone: string; error: string };

/** Who a number belongs to, in words ops recognise. */
async function describeNumber(phone: string) {
  const [pro] = await db
    .select({ name: pros.name })
    .from(pros)
    .where(eq(pros.phone, phone))
    .limit(1);
  if (pro) return { kind: "pro" as const, text: `meistras ${pro.name}` };
  const [lead] = await db
    .select({ name: fixerLeads.name })
    .from(fixerLeads)
    .where(eq(fixerLeads.phone, phone))
    .limit(1);
  if (lead) return { kind: "lead" as const, text: `kandidatas ${lead.name}` };
  const recent = await db
    .select({
      name: requests.name,
      phone: requests.phone,
      code: requests.publicCode,
    })
    .from(requests)
    .where(gte(requests.createdAt, new Date(Date.now() - 30 * 24 * HOUR)));
  const customer = recent
    .reverse()
    .find((row) => normalizePhone(row.phone) === phone);
  if (customer) {
    return {
      kind: "customer" as const,
      text: `klientas ${customer.name} (${customer.code})`,
    };
  }
  return { kind: "other" as const, text: phone };
}

/** Ids of texts that are themselves a second try. */
const isRetryId = (id: string) => /^(rf-|r\d-)/.test(id);
/** A failed text is sent again only while it is still worth reading. */
const RESEND_WITHIN_MS = 6 * HOUR;

/**
 * Tells ops about texts the phone failed to send: who each was for and what
 * it said, once per text. A text to a customer or a signed-up fixer that
 * never left the phone is sent one more time (job texts to leads have their
 * own retry). Returns how many failures were new.
 */
export async function reportFailedTexts(
  failures: Failure[],
  now = Date.now(),
  /** Texts that never left the phone lately: two point at an empty SIM. */
  recentUnsent = failures.filter((failure) => neverLeftPhone(failure.error))
    .length,
) {
  const fresh: Failure[] = [];
  for (const failure of failures) {
    if (!failure.id) continue;
    if (await claimMark(`sms-fail:${failure.id}`, ONCE, now))
      fresh.push(failure);
  }
  if (fresh.length === 0) return 0;

  const rows = new Map(
    (await sentTextsByGatewayId(fresh.map((failure) => failure.id))).map(
      (row) => [row.gatewayId, row],
    ),
  );
  // A text the site has no record of (typed on the phone, or older than
  // this record) is nothing ops can act on: marked as seen, not announced.
  const known = fresh.filter((failure) => rows.has(failure.id));
  if (known.length === 0) return 0;
  const lines: string[] = [];
  for (const failure of known) {
    const row = rows.get(failure.id)!;
    const who = await describeNumber(row.phone);
    const unsent = neverLeftPhone(failure.error);
    let outcome = unsent
      ? ""
      : " (operatorius nepatvirtino pristatymo; gavėjas galėjo gauti)";
    if (isRetryId(failure.id)) {
      outcome = " (tai jau buvo pakartotinis siuntimas)";
    } else if (
      unsent &&
      (who.kind === "customer" || who.kind === "pro") &&
      now - row.createdAt.getTime() <= RESEND_WITHIN_MS &&
      withinAlertHours(now) &&
      !/prisijungimo nuoroda/i.test(row.body)
    ) {
      const again = await resendFailedSms(
        row.phone,
        row.body,
        `rf-${failure.id}`.slice(0, 36),
      );
      outcome = again
        ? " → siunčiame dar kartą"
        : " → pakartoti nepavyko, parašykite patys";
    }
    lines.push(
      `• ${who.text}: „${row.body.slice(0, 60)}${row.body.length > 60 ? "…" : ""}“. Klaida: ${failure.error}${outcome}`,
    );
  }
  const shown = lines.slice(0, 8);
  if (lines.length > shown.length) {
    shown.push(`… ir dar ${lines.length - shown.length}`);
  }
  await sendOpsAlert(
    [
      `❌ Telefonas neišsiuntė ${known.length} SMS:`,
      ...shown,
      recentUnsent >= 2
        ? "🪫 Kelios SMS iš eilės neišėjo: greičiausiai SIM sąskaitoje baigėsi pinigai arba SMS paketas. Papildykite sąskaitą."
        : null,
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return known.length;
}

/** The phone's state and the last hours' failed texts. */
export async function checkSms(now = Date.now()) {
  const config = smsGatewayConfig();
  if (!config) return { skipped: true };
  const report = await gatewayReport(config, new Date(now - 6 * HOUR));
  const phone = await checkPhone(report, now);
  const failed = await reportFailedTexts(report.failures, now);
  // Job texts to leads that never left the phone go out again, but not on
  // every run: with an empty SIM that would burn every retry in an hour.
  let retried = 0;
  if (
    report.failures.some((failure) => neverLeftPhone(failure.error)) &&
    withinSmsHours(now) &&
    (await claimMark("lead-retry", 2 * HOUR, now))
  ) {
    retried = await retryFailedLeadOffers(report, now);
  }
  return { phone, failed, retried };
}

/** Makes sure the phone reports failed texts and pings to our webhook. */
async function ensureHooks(now: number) {
  if (!(await claimMark("event-webhooks", 6 * HOUR, now))) return "fresh";
  return ensureEventWebhooks(getAppUrl());
}

/** Marks nobody will ever read again are dropped after a month. */
async function pruneMarks(now: number) {
  if (!(await claimMark("prune-marks", 24 * HOUR, now))) return 0;
  const old = new Date(now - 30 * 24 * HOUR);
  let removed = 0;
  for (const prefix of [
    "sms-fail:",
    "hook:",
    "job-",
    "wave",
    "first:",
    "email-fail:",
  ]) {
    const rows = await db
      .delete(opsMarks)
      .where(and(like(opsMarks.key, `${prefix}%`), lte(opsMarks.at, old)))
      .returning({ key: opsMarks.key });
    removed += rows.length;
  }
  return removed;
}

/**
 * The flow's state right now, for a person or the admin assistant to read:
 * the phone, the last hours' texts, and where every open request's search
 * for a fixer stands. Reads only; sends nothing.
 */
export async function flowHealth(now = Date.now()) {
  const config = smsGatewayConfig();
  let sms: unknown = "The site does not send texts through the phone.";
  if (config) {
    try {
      const report = await gatewayReport(config, new Date(now - 6 * HOUR));
      const ping = await getMark("phone-ping");
      const seen = Math.max(
        report.phoneLastSeen?.getTime() ?? 0,
        ping?.at.getTime() ?? 0,
      );
      sms = {
        phoneLastSeenMinutesAgo: seen ? Math.round((now - seen) / MIN) : null,
        phoneOnline: seen ? now - seen <= phoneOfflineMs() : null,
        textsLast6Hours: report.counts,
        failed: report.failures.map((failure) => ({
          id: failure.id,
          error: failure.error,
          leftThePhone: !neverLeftPhone(failure.error),
        })),
      };
    } catch (error) {
      sms = `The SMS gateway could not be asked: ${String(error instanceof Error ? error.message : error).slice(0, 160)}`;
    }
  }
  const tick = await getMark("tick");
  const open = [];
  for (const request of await openRequests(now)) {
    const facts = await searchFacts(request);
    open.push({
      code: request.publicCode,
      status: request.status,
      wish: offerView(request).when,
      hoursOld: Math.round((now - request.createdAt.getTime()) / HOUR),
      fixersTold: facts.told,
      fixersSaidYes: facts.yes,
      fallbackRoundsSent: facts.waves,
      nextStep: waveStep(request, facts, now, fallbackWaves()),
      customerSilentHours:
        facts.customerWaitingSince === null
          ? null
          : Math.round((now - facts.customerWaitingSince) / HOUR),
      warningsDue: jobAlerts(request, facts, now),
    });
  }
  return {
    textsPaused: Boolean(await textsPauseState()),
    watchdogLastRanMinutesAgo: tick
      ? Math.round((now - tick.at.getTime()) / MIN)
      : null,
    sms,
    openRequests: open,
  };
}

/* ------------------------------------------------------------------ */
/* One run                                                             */
/* ------------------------------------------------------------------ */

/** A part that keeps failing is itself worth a message, a few times a day. */
const PART_ALERT_EVERY_MS = 6 * HOUR;

const partNames: Record<string, string> = {
  sms: "SMS telefono patikra (SMS Gateway neatsako arba atmetė prisijungimą)",
  rounds: "pasiūlymų siuntimas kitiems meistrams",
  jobs: "užklausų be meistro patikra",
  reminders: "priminimai meistrams, neatsakiusiems į pasiūlymą",
  hooks: "telefono pranešimų (webhook) registracija",
  prune: "senų žymų valymas",
};

/**
 * Everything the watchdog does, each part on its own so one failure never
 * hides the others. Safe to run as often as you like.
 */
export async function runWatchdog(now = Date.now()) {
  const parts: [string, () => Promise<unknown>][] = [
    ["sms", () => checkSms(now)],
    ["rounds", () => sendFallbackRounds(now)],
    ["jobs", () => checkJobs(now)],
    ["reminders", () => remindUnansweredOffers(now)],
    ["hooks", () => ensureHooks(now)],
    ["prune", () => pruneMarks(now)],
  ];
  const result: Record<string, unknown> = {};
  for (const [name, run] of parts) {
    try {
      result[name] = await run();
      await clearMark(`watchdog-error:${name}`);
    } catch (error) {
      console.error(`[watchdog] ${name} failed`, error);
      result[name] = "error";
      try {
        if (
          withinAlertHours(now) &&
          (await claimMark(`watchdog-error:${name}`, PART_ALERT_EVERY_MS, now))
        ) {
          await sendOpsAlert(
            `⚠️ Automatinė patikra nepavyko: ${partNames[name] ?? name}. Klaida: ${String(error instanceof Error ? error.message : error).slice(0, 200)}`,
          );
        }
      } catch (alertError) {
        console.error("[watchdog] alert failed", alertError);
      }
    }
  }
  console.info("[watchdog]", JSON.stringify(result));
  return result;
}

/** However often it is asked, the watchdog runs at most this often. */
const TICK_EVERY_MS = 4 * MIN;

/**
 * Runs the watchdog unless it ran in the last minutes. Called by /api/tick
 * and after anything that shows the site is awake (a received text), so the
 * checks do not depend on one caller keeping its schedule.
 */
export async function tickIfDue(now = Date.now()) {
  if (!(await claimMark("tick", TICK_EVERY_MS, now))) return false;
  await runWatchdog(now);
  return true;
}
