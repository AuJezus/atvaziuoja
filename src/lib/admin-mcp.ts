import { isTestPro } from "@/lib/admin-rules";
import { z } from "zod";
import type { Pro, Request } from "@/db/schema";
import { getCategory, getProblemLabels } from "@/config/catalog";
import {
  proAreaLabel,
  proAvailabilityLabel,
  proTradeLabel,
} from "@/config/pro-options";
import {
  ageLabel,
  groupFor,
  isStale,
  priorityOf,
  rankPros,
  waitingMs,
} from "@/lib/admin-queue";
import {
  AdminError,
  addRequestNote,
  closeAbandonedRequests,
  confirmVisit,
  findRequest,
  getWaitlist,
  importFixerLeads,
  listFixerLeads,
  listPros,
  proLastSignIns,
  sendProWelcome,
  listRequests,
  retriage,
  saveReplyDraft,
  sendReply,
  setRequestStatus,
  updatePro,
  recentTexts,
  resendFixerConfirmation,
} from "@/lib/admin-service";
import { statusUrl } from "@/lib/app-url";
import { attributionLabel } from "@/lib/attribution";
import { normalizePhone, sendManualSms } from "@/lib/notifications";
import { setTextsPaused, textsPaused, textsPauseState } from "@/lib/sms-pause";
import { plainSms, smsParts } from "@/lib/sms-gateway";
import { recentCalls } from "@/lib/call-assistant";
import { recentSms } from "@/lib/sms-history";
import { sendOfferToCustomer } from "@/lib/pro/customer-offers";
import {
  adminCloseOut,
  adminSendReviewRequest,
  closeoutSummary,
  listReviews,
  setReviewHidden,
} from "@/lib/closeout/service";
import { loadPriceData, type PriceGroup } from "@/lib/closeout/prices";
import { loadOffersForRequest } from "@/lib/pro/offers";
import { flowHealth } from "@/lib/watchdog";

/**
 * The admin as a set of tools for an AI assistant (Model Context Protocol).
 * Each tool is a thin wrapper over admin-service, so an assistant can do what
 * the admin screens do, and nothing more.
 */

const CUSTOMER_WARNING =
  "This sends a real message to a real customer and cannot be undone. Only call it after the owner has approved this exact message or action.";

function summary(row: Request, now: number) {
  const open = groupFor(row.status) !== null;
  return {
    code: row.publicCode,
    status: row.status,
    service: getCategory(row.category)?.label ?? row.category,
    problems: getProblemLabels(row.category, row.problems),
    urgency: row.urgency,
    priority: open ? priorityOf(row) : undefined,
    waiting: open ? ageLabel(waitingMs(row, now)) : undefined,
    overdue: open ? isStale(row, now) : undefined,
    address: `${row.address}, ${row.city}`,
    preferredTime:
      [row.preferredDate, row.preferredTimeWindow].filter(Boolean).join(" ") ||
      null,
    customer: { name: row.name, phone: row.phone, language: row.locale },
    createdAt: row.createdAt.toISOString(),
    // Where the customer came from: utm source, ad click or referrer.
    source: attributionLabel(row),
    spamLikely: row.aiTriage?.spamLikely ?? undefined,
    aiSummary: row.aiTriage?.summary ?? row.aiSummary ?? undefined,
    nextStep: row.aiTriage?.nextStep ?? undefined,
    replySent: Boolean(row.replySentAt),
    fixer: row.meistrasName
      ? { name: row.meistrasName, arrival: row.arrivalWindow }
      : undefined,
  };
}

function proSummary(pro: Pro, lastSignIn?: Date) {
  return {
    id: pro.id,
    name: pro.name,
    // Our own test account: never offer it a customer's job.
    test: isTestPro(pro) || undefined,
    phone: pro.phone,
    email: pro.email,
    status: pro.status,
    trades: pro.trades.map(proTradeLabel),
    areas: pro.areas.map(proAreaLabel),
    availability: pro.availability.map(proAvailabilityLabel),
    note: pro.note,
    adminNotes: pro.adminNotes,
    language: pro.locale,
    signedUp: pro.createdAt.toISOString(),
    // What the fixer has done in their dashboard, to see who is engaged.
    dashboard: {
      lastSignIn: lastSignIn?.toISOString() ?? null,
      workHoursSet: Boolean(pro.workHours),
      invoiceDetailsSet: Boolean(pro.seller),
    },
  };
}

async function detail(row: Request, now: number) {
  const signIns = await proLastSignIns();
  const ranked = rankPros(
    (await listPros()).filter(
      (pro) =>
        (pro.status === "new" || pro.status === "active") && !isTestPro(pro),
    ),
    {
      category: row.category,
      areaId: row.aiTriage?.areaId ?? null,
      urgent: priorityOf(row) === "urgent",
    },
  );
  const after = await closeoutSummary(row);
  return {
    ...summary(row, now),
    // What happened after the visit: the fixer's answer and the review.
    afterVisit: {
      fixerAskedAt: after.closeout?.askedAt?.toISOString() ?? null,
      timesAsked: after.closeout?.askCount ?? 0,
      outcome: after.closeout?.outcome ?? null,
      finalPriceEur: after.closeout?.finalPrice ?? null,
      answeredVia: after.closeout?.via ?? null,
      answeredAt: after.closeout?.answeredAt?.toISOString() ?? null,
      reviewRequestedAt: after.closeout?.reviewAskedAt?.toISOString() ?? null,
      customerReport: after.closeout?.customerReport ?? null,
      review: after.review
        ? {
            rating: after.review.rating,
            text: after.review.text,
            shownAs: after.review.authorName,
            hidden: after.review.hidden,
            at: after.review.createdAt.toISOString(),
          }
        : null,
    },
    customer: {
      name: row.name,
      phone: row.phone,
      email: row.email,
      language: row.locale,
    },
    description: row.description,
    customerNote: row.note,
    fixerBrief: row.aiSummaryLt,
    interview: row.aiFacts ?? [],
    photos: row.imageUrls ?? [],
    estimate: {
      priceFrom: row.estimatedPriceFrom,
      priceTo: row.estimatedPriceTo,
      durationFrom: row.estimatedDurationFrom,
      durationTo: row.estimatedDurationTo,
      durationUnit: row.estimatedDurationUnit,
    },
    entry: { code: row.entranceCode, instructions: row.entryInstructions },
    triage: row.aiTriage,
    replyDraft: row.replyDraft,
    replySentAt: row.replySentAt?.toISOString() ?? null,
    adminNotes: row.adminNotes,
    cancelReason: row.cancelReason,
    statusPage: statusUrl(row.publicCode),
    // Fixers who were offered this job and what they and the customer said.
    fixerOffers: (await loadOffersForRequest(row.id)).map(({ offer, pro }) => ({
      proId: pro.id,
      name: pro.name,
      phone: pro.phone,
      answer: offer.status,
      price: offer.quote,
      answeredAt: offer.respondedAt?.toISOString() ?? null,
      sentToCustomerAt: offer.customerSentAt?.toISOString() ?? null,
      visitTimeShownToCustomer: offer.visitWindow,
      customerAnswer: offer.customerAnswer,
    })),
    suggestedFixers: ranked.slice(0, 5).map((entry) => ({
      ...proSummary(entry.pro, signIns.get(entry.pro.id)),
      doesThisTrade: entry.tradeMatch,
      worksInThisArea: entry.areaMatch,
    })),
  };
}

type Tool = {
  name: string;
  description: string;
  schema: z.ZodObject<z.ZodRawShape>;
  readOnly?: boolean;
  run: (args: Record<string, unknown>, now: number) => Promise<unknown>;
};

const code = z
  .string()
  .describe("Request code such as ATV-AB12CD34 (any letter case).");

function tool<S extends z.ZodRawShape>(
  name: string,
  description: string,
  shape: S,
  run: (args: z.infer<z.ZodObject<S>>, now: number) => Promise<unknown>,
  readOnly = false,
): Tool {
  return {
    name,
    description,
    schema: z.object(shape),
    readOnly,
    run: run as Tool["run"],
  };
}

export const adminTools: Tool[] = [
  tool(
    "list_requests",
    'List customer requests. view "needs" (default) = open ones that still need action, sorted newest first; "closed" = done and cancelled; "all" = everything. Optional search matches code, name, phone, email or address.',
    {
      view: z.enum(["needs", "closed", "all"]).optional(),
      search: z.string().optional(),
      limit: z.number().int().min(1).max(200).optional(),
    },
    async ({ view, search, limit }, now) => {
      const rows = await listRequests(view ?? "needs");
      const query = search?.trim().toLowerCase();
      const matched = query
        ? rows.filter((row) =>
            [row.publicCode, row.name, row.phone, row.email, row.address]
              .join(" ")
              .toLowerCase()
              .includes(query),
          )
        : rows;
      return {
        total: matched.length,
        requests: matched.slice(0, limit ?? 50).map((row) => summary(row, now)),
      };
    },
    true,
  ),
  tool(
    "get_request",
    "Full details of one request: customer contact, interview answers, photos, AI triage, reply draft, notes, the best-matching signed-up fixers, and fixerOffers: which fixers were offered the job, their answer and price, and whether the customer was shown the offer and accepted it.",
    { code },
    async (args, now) => detail(await findRequest(args.code), now),
    true,
  ),
  tool(
    "set_request_status",
    "Change a request's status: new, reviewing (finding a fixer), confirmed, done or cancelled. Cancelling is silent unless notifyCustomer is true; with notifyCustomer the customer gets a cancellation email and SMS, which needs the owner's approval first. To confirm a visit use confirm_visit instead.",
    {
      code,
      status: z.enum(["new", "reviewing", "confirmed", "done", "cancelled"]),
      note: z
        .string()
        .optional()
        .describe("Internal note appended to admin notes."),
      cancelReason: z.string().optional(),
      notifyCustomer: z.boolean().optional(),
    },
    async (args, now) => {
      const result = await setRequestStatus({ ref: args.code, ...args });
      return {
        ...summary(result.request, now),
        customerNotified: result.customerNotified,
      };
    },
  ),
  tool(
    "close_out_job",
    'Close a confirmed visit after it happened (normally the fixer does this from their link or by SMS). outcome "done" marks the request done and records finalPrice in euros; "fixer_no_show" sends the request back to finding a fixer; "customer_cancelled" closes it as cancelled. No outcome messages the customer, except done with askReview true, which sends the customer a review request by email and SMS and needs the owner\'s approval first.',
    {
      code,
      outcome: z.enum(["done", "fixer_no_show", "customer_cancelled"]),
      finalPrice: z.number().min(0).max(100000).optional(),
      askReview: z.boolean().optional(),
    },
    async (args, now) => {
      const result = await adminCloseOut({ ref: args.code, ...args });
      return {
        ...summary(result.request, now),
        reviewRequest:
          typeof result.review === "object"
            ? result.review
            : result.review === "already"
              ? "already asked"
              : "not sent",
      };
    },
  ),
  tool(
    "send_review_request",
    `Ask the customer of a request that is done for a review, by email and SMS, once. Fails if they were already asked or already left one. ${CUSTOMER_WARNING}`,
    { code },
    async (args) => adminSendReviewRequest(args.code),
  ),
  tool(
    "list_reviews",
    "Every customer review, newest first: stars, text, the first name it is shown with, the request code, the fixer, and whether it is hidden from the public site. Reviews are written only by customers of finished jobs.",
    {},
    async () => ({
      reviews: (await listReviews()).map(
        ({ review, code: requestCode, fixer }) => ({
          code: requestCode,
          rating: review.rating,
          text: review.text,
          shownAs: review.authorName,
          fixer,
          hidden: review.hidden,
          at: review.createdAt.toISOString(),
        }),
      ),
    }),
    true,
  ),
  tool(
    "job_price_stats",
    "The price dataset built from real jobs: per trade and per exact job, how many were booked, the final price customers paid (min, median, max), the median fixer quote, the median estimate the site showed, and how often the final price landed below, inside or above that estimate. Also every job behind it (estimate, quote, final price). roughHours is only a guess, from the agreed arrival time to when the fixer marked the job done the same day; null when it cannot be guessed. Test fixers are left out. Use it to check the site's price estimates.",
    {},
    async () => {
      const data = await loadPriceData();
      const stats = (group: PriceGroup) => ({
        service: group.service,
        job: group.job,
        problemIds: group.problemIds,
        jobs: group.jobs,
        withFinalPrice: group.withFinalPrice,
        finalPriceEur: {
          min: group.finalMin,
          median: group.finalMedian,
          max: group.finalMax,
        },
        medianQuoteEur: group.quoteMedian,
        medianSiteEstimateEur: group.estimateMedian,
        finalVsSiteEstimate: {
          below: group.belowEstimate,
          inside: group.insideEstimate,
          above: group.aboveEstimate,
        },
        medianRoughHours: group.roughHoursMedian,
      });
      return {
        all: stats(data.all),
        byJobType: data.groups.map((group) => ({
          category: group.category,
          ...stats(group),
        })),
        jobs: data.rows.map((row) => ({
          code: row.code,
          category: row.category,
          service: row.service,
          problems: row.problems,
          status: row.status,
          siteEstimateEur: row.estimate,
          fixerQuote: row.quoteText,
          fixerQuoteEur: row.quote,
          finalPriceEur: row.finalPrice,
          siteEstimateHours: row.estimatedHours,
          roughHours: row.roughHours,
          fixer: row.fixer,
          closedAt: row.closedAt?.toISOString() ?? null,
        })),
      };
    },
    true,
  ),
  tool(
    "set_review_hidden",
    "Take a customer's review off the public site (hidden true) or put it back (false). Only for abuse or personal data in the text: low ratings stay public.",
    { code, hidden: z.boolean() },
    async (args) => {
      const review = await setReviewHidden(args.code, args.hidden);
      return { code: args.code, hidden: review.hidden };
    },
  ),
  tool(
    "add_request_note",
    "Append an internal, timestamped note to a request. Customers never see it.",
    { code, note: z.string() },
    async (args, now) =>
      summary(await addRequestNote(args.code, args.note), now),
  ),
  tool(
    "save_reply_draft",
    "Store a draft reply to the customer on the request, in the customer's language. Nothing is sent. The owner can send it from the admin with one tap.",
    { code, text: z.string() },
    async (args) => {
      const row = await saveReplyDraft(args.code, args.text);
      return { code: row.publicCode, replyDraft: row.replyDraft };
    },
  ),
  tool(
    "send_reply",
    `Email a message to the customer (and SMS it when sms is true; SMS costs money). Uses the stored draft when text is omitted. A new request moves to "reviewing". ${CUSTOMER_WARNING}`,
    { code, text: z.string().optional(), sms: z.boolean().optional() },
    async (args) => {
      const result = await sendReply({ ref: args.code, ...args });
      return {
        code: result.request.publicCode,
        delivered: result.delivered,
        email: result.email,
        sms: result.sms,
        status: result.request.status,
      };
    },
  ),
  tool(
    "confirm_visit",
    `Assign a fixer and an arrival window, set the request to confirmed, and tell the customer by email and SMS. A signed-up fixer is told too (SMS, and email when they have one) and gets the job in their account. Give proId for a signed-up fixer (see list_fixers) or fixerName and fixerPhone for anyone else. Only confirm after the fixer has agreed to the job. ${CUSTOMER_WARNING}`,
    {
      code,
      arrivalWindow: z
        .string()
        .describe('In the customer\'s language, e.g. "Rytoj 14:00–16:00".'),
      proId: z.string().optional(),
      fixerName: z.string().optional(),
      fixerPhone: z.string().optional(),
      fixerRole: z.string().optional(),
      noteToCustomer: z.string().optional(),
    },
    async (args, now) => {
      const result = await confirmVisit({ ref: args.code, ...args });
      return { ...summary(result.request, now), fixerTold: result.fixerTold };
    },
  ),
  tool(
    "send_offer_to_customer",
    `Pass a fixer's accepted offer (see fixerOffers in get_request) on to the customer: they get an email and an SMS with the fixer's name, price and visit time, and accept or decline on their status page. Accepting confirms the visit, texts the fixer and puts the job in the fixer's account. This happens by itself when a fixer says yes; use this tool for an offer that was not sent, or with again to email it once more. visitWindow overrides the visit time taken from the customer's wish and must be in the customer's language. ${CUSTOMER_WARNING}`,
    {
      code,
      proId: z.string(),
      visitWindow: z.string().optional(),
      again: z.boolean().optional(),
    },
    async (args) => {
      const row = await findRequest(args.code);
      const result = await sendOfferToCustomer({
        requestId: row.id,
        proId: args.proId,
        visitWindow: args.visitWindow,
        again: args.again,
      });
      if (!result.sent)
        throw new AdminError(`Nothing was sent: ${result.reason}`);
      return { code: row.publicCode, ...result };
    },
  ),
  tool(
    "resend_fixer_confirmation",
    "Text (and email, when there is one) the booked fixer of a confirmed request once more that the job is theirs, with the link to it. Use when the first text did not reach them; check with get_texts.",
    { code },
    async (args) => resendFixerConfirmation(args.code),
  ),
  tool(
    "send_text",
    "Send one text (SMS) from the business phone to any number, for example to answer a fixer who replied by text. This sends a real text to a real person and cannot be undone: only call it on the owner's word, and for a customer only with the exact text approved. Accents are removed and the euro sign becomes EUR before sending; keep it under 160 characters when possible. Returns the text as sent and how many SMS parts it takes; it is handed to the phone, not yet delivered.",
    { phone: z.string().min(6).max(20), text: z.string().min(1).max(459) },
    async (args) => {
      const phone = normalizePhone(args.phone);
      if (!/^\+\d{8,15}$/.test(phone))
        throw new AdminError("That does not look like a phone number.");
      const text = plainSms(args.text.trim());
      if (!text) throw new AdminError("The text is empty.");
      if (await textsPaused())
        throw new AdminError(
          "All texts are paused (see set_texts_paused). Nothing was sent.",
        );
      if (!(await sendManualSms(phone, text)))
        throw new AdminError("The business phone did not take the text.");
      return { phone, text, parts: smsParts(text) };
    },
  ),
  tool(
    "set_texts_paused",
    "The one switch for every text (SMS) the site sends. paused true stops all of them at once: customer news, job offers and invitations to fixers, retries, automatic replies and send_text. Customers and signed-up fixers still get their emails, received texts are still read, Telegram alerts still arrive; fixers known only by phone number hear of no jobs meanwhile. paused false sends texts again: requests of the last 48 hours that reached no fixer get their round at the next check, and invitations continue at the next weekday round. Texts not sent while paused are not sent later. Only on the owner's word. Without paused, just reports the state.",
    {
      paused: z.boolean().optional(),
      reason: z.string().max(200).optional(),
    },
    async (args) => {
      const state =
        args.paused === undefined
          ? await textsPauseState()
          : await setTextsPaused(args.paused, args.reason?.trim() || null);
      return state
        ? {
            paused: true,
            since: state.since,
            reason: state.note,
            ...(state.byEnv
              ? {
                  note: "Paused by SMS_PAUSED=1 in the site's environment: remove it in Vercel and redeploy to send texts again.",
                }
              : {}),
          }
        : { paused: false };
    },
  ),
  tool(
    "list_calls",
    "Read the phone calls the AI assistant answered, newest first: time, caller's number, length, the job it wrote down, what it did or passed on, and the whole conversation. With phone, only that caller's calls. Covers calls since 2027-01-02.",
    {
      phone: z.string().min(6).max(20).optional(),
      limit: z.number().int().min(1).max(50).optional(),
    },
    async (args) => {
      const phone = args.phone ? normalizePhone(args.phone) : null;
      return { calls: await recentCalls(phone, args.limit ?? 10) };
    },
    true,
  ),
  tool(
    "list_texts",
    "Read the texts (SMS) the business phone sent for the site and received, newest first: time, direction (out = we sent, in = they wrote), number and the text. With phone, only the conversation with that number. Covers texts since 2026-12-17 evening; replies sent as RCS chats and texts typed on the phone by hand are not seen. Whether a sent text arrived is in get_texts.",
    {
      phone: z.string().min(6).max(20).optional(),
      limit: z.number().int().min(1).max(200).optional(),
    },
    async (args) => {
      const phone = args.phone ? normalizePhone(args.phone) : null;
      return { texts: await recentSms(phone, args.limit ?? 50) };
    },
    true,
  ),
  tool(
    "flow_health",
    "Is the job flow healthy right now? Reports when the automatic check (watchdog, every ~10 minutes) last ran, whether the business phone is online, the last 6 hours of texts by state with the failed ones, and for every open request: how many fixers were told, how many said yes, how many fallback rounds went out, what the automation does next (first / next round, exhausted, or nothing) and which warnings are due. Reads only; sends nothing.",
    {},
    async (_args, now) => flowHealth(now),
    true,
  ),
  tool(
    "get_texts",
    "What the business phone did with the last 24 hours of texts to the customer and the booked fixer of a request: each text's state (Pending, Processed, Sent, Delivered, Failed) and the error when it failed. A text counts as arrived only when Delivered.",
    { code },
    async (args) => {
      const row = await findRequest(args.code);
      const texts = await recentTexts(
        [row.phone, row.meistrasPhone ?? ""].filter(Boolean),
      );
      if (!texts)
        throw new AdminError("The business phone could not be asked.");
      return {
        code: row.publicCode,
        customer: texts.find((entry) => entry.phone === row.phone)?.texts ?? [],
        fixer:
          texts.find((entry) => entry.phone === row.meistrasPhone)?.texts ?? [],
      };
    },
    true,
  ),
  tool(
    "run_ai_triage",
    "Re-run the AI triage (summary, priority, spam check, missing details, next step) for a request. replaceDraft also rewrites the stored reply draft.",
    { code, replaceDraft: z.boolean().optional() },
    async (args) => {
      const row = await retriage(args.code, args.replaceDraft === true);
      return {
        code: row.publicCode,
        triage: row.aiTriage,
        replyDraft: row.replyDraft,
      };
    },
  ),
  tool(
    "close_abandoned_requests",
    "Close every new or reviewing request that has waited past the abandoned limit, without messaging the customers. Confirmed visits are never touched. Returns the closed codes.",
    {},
    async () => {
      const closed = await closeAbandonedRequests();
      return { closed: closed.length, codes: closed };
    },
  ),
  tool(
    "list_fixers",
    "List fixers who signed up on /meistrams, with trades, areas, availability and status (new, active, paused, rejected).",
    {},
    async () => {
      const [fixers, signIns] = await Promise.all([
        listPros(),
        proLastSignIns(),
      ]);
      return {
        fixers: fixers.map((pro) => proSummary(pro, signIns.get(pro.id))),
      };
    },
    true,
  ),
  tool(
    "list_waitlist",
    "People waiting outside Vilnius, per city: customers who left an email on the request form because we do not work at their address yet, and signed-up fixers who work there. Use it to judge when a new city is worth opening.",
    {},
    async () => {
      const { cities, customerEmails } = await getWaitlist();
      return {
        cities,
        customers: customerEmails.map((entry) => ({
          city: entry.city,
          email: entry.email,
          at: new Date(entry.at).toISOString(),
        })),
      };
    },
    true,
  ),
  tool(
    "list_fixer_leads",
    "Fixers found from public listings who have not signed up. Each new customer request is texted (SMS, costs money) to a few matching leads; a lead who accepts becomes a signed-up fixer. Shows every lead with status (new, joined, stopped), how many texts in a row they ignored, and SMS totals.",
    {},
    async () => {
      const { leads, sms } = await listFixerLeads();
      return {
        sms,
        leads: leads.map((lead) => ({
          name: lead.name,
          phone: lead.phone,
          trades: lead.trades.map(proTradeLabel),
          onlyProblems: lead.onlyProblems ?? undefined,
          status: lead.status,
          ignoredInARow: lead.unanswered,
          lastSmsAt: lead.lastSmsAt?.toISOString() ?? null,
          invitedAt: lead.invitedAt?.toISOString() ?? null,
          source: lead.source,
        })),
      };
    },
    true,
  ),
  tool(
    "import_fixer_leads",
    "Add fixers as SMS leads. Only use business phone numbers the fixer publishes for customers. trades are category ids (santechnikas, elektrikas, baldininkas, dazytojas, meistras, valymas, sodas); onlyProblems optionally limits a specialist to certain job ids (e.g. a locksmith: trades [meistras], onlyProblems [spynu-keitimas]). Known phones are skipped. Nothing is texted by this call.",
    {
      leads: z
        .array(
          z.object({
            name: z.string(),
            phone: z.string(),
            trades: z.array(z.string()),
            onlyProblems: z.array(z.string()).optional(),
            source: z.string().optional(),
          }),
        )
        .min(1)
        .max(200),
    },
    async (args) => importFixerLeads(args.leads),
  ),
  tool(
    "update_fixer",
    "Change a signed-up fixer's status (new, active, paused, rejected) and/or append an internal note. Pausing or rejecting signs the fixer out of their dashboard.",
    {
      id: z.string(),
      status: z.enum(["new", "active", "paused", "rejected"]).optional(),
      note: z.string().optional(),
    },
    async (args) => proSummary(await updatePro(args)),
  ),
  tool(
    "send_fixer_welcome",
    "Email a signed-up fixer the welcome message in their language, with a button that opens their dashboard signed in (valid 7 days). Sent automatically on sign-up; use this to re-send it or for fixers who signed up earlier. Fails if the fixer has no email, is paused or rejected, or the email provider refuses.",
    { id: z.string() },
    async (args) => ({
      sent: true,
      fixer: proSummary(await sendProWelcome(args.id)),
    }),
  ),
];

type JsonRpc = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
};

const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

function ok(id: JsonRpc["id"], result: unknown) {
  return { jsonrpc: "2.0", id, result };
}

function fail(id: JsonRpc["id"], codeNumber: number, message: string) {
  return {
    jsonrpc: "2.0",
    id: id ?? null,
    error: { code: codeNumber, message },
  };
}

/** Handles one JSON-RPC message; returns null for notifications. */
export async function handleMcpMessage(message: JsonRpc) {
  const { id, method, params } = message;
  if (id === undefined || id === null) return null; // notification

  switch (method) {
    case "initialize": {
      const asked = String(params?.protocolVersion ?? "");
      return ok(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked)
          ? asked
          : PROTOCOL_VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: "atvaziuoja-admin", version: "1.0.0" },
        instructions:
          "Admin tools for Atvažiuoja.lt, a Vilnius home-repair request service. Start with list_requests. Customers write in Lithuanian, English or Russian; reply in their language. Never send a customer message or confirm a visit without the owner's approval.",
      });
    }
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, {
        tools: adminTools.map((entry) => ({
          name: entry.name,
          description: entry.description,
          inputSchema: z.toJSONSchema(entry.schema),
          annotations: { readOnlyHint: entry.readOnly === true },
        })),
      });
    case "tools/call": {
      const entry = adminTools.find((item) => item.name === params?.name);
      if (!entry)
        return fail(id, -32602, `Unknown tool: ${String(params?.name)}`);
      const parsed = entry.schema.safeParse(params?.arguments ?? {});
      const text = (value: string, isError = false) =>
        ok(id, { content: [{ type: "text", text: value }], isError });
      if (!parsed.success) {
        return text(
          `Invalid arguments: ${parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")}`,
          true,
        );
      }
      try {
        const result = await entry.run(parsed.data, Date.now());
        return text(JSON.stringify(result, null, 1));
      } catch (error) {
        if (error instanceof AdminError) return text(error.message, true);
        console.error("[mcp tool error]", entry.name, error);
        return text("The admin action failed unexpectedly.", true);
      }
    }
    default:
      return fail(id, -32601, `Method not found: ${String(method)}`);
  }
}
