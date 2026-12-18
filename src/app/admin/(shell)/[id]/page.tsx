import { closeoutSummary } from "@/lib/closeout/service";
import { loadOffersForRequest } from "@/lib/pro/offers";
import { recentTexts } from "@/lib/admin-service";
import { ProLink as Link } from "@/components/pro/link";
import { SubmitButton } from "@/components/pro/pending";
import { notFound, redirect } from "next/navigation";
import { desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { pros, requests } from "@/db/schema";
import { proAreaLabel, proAvailabilityLabel } from "@/config/pro-options";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  adminCloseOutAction,
  adminConfirmVisitAction,
  adminSendReviewRequestAction,
  adminSetReviewHiddenAction,
  adminResendFixerConfirmationAction,
  adminSendOfferToCustomerAction,
  adminRetriageAction,
  adminSendReplyAction,
  adminUpdateStatusAction,
} from "@/lib/actions";
import { priorityOf, rankPros } from "@/lib/admin-queue";
import {
  adminProblems,
  fixerIsOn,
  isAdminProblem,
  isClosed,
  isTestPro,
} from "@/lib/admin-rules";
import { AdminBackLink } from "@/components/admin/admin-nav";
import { cn } from "@/lib/utils";
import { getCategory, getProblemLabels } from "@/config/catalog";
import { attributionLabel, readablePath } from "@/lib/attribution";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  new: "New",
  reviewing: "Finding fixer",
  confirmed: "Confirmed",
  done: "Done",
  cancelled: "Cancelled",
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    reply?: string;
    problem?: string;
    visit?: string;
    closeout?: string;
  }>;
};

const SECTION = "pro-card scroll-mt-6 md:p-5";

const outcomeLabels = {
  done: "Job done",
  fixer_no_show: "Fixer did not come",
  customer_cancelled: "Customer cancelled or was not there",
} as const;

const closeoutNotes: Record<string, { ok: boolean; text: string }> = {
  done: { ok: true, text: "Closed as done. The customer was not messaged." },
  "done-asked": {
    ok: true,
    text: "Closed as done. The customer was asked for a review.",
  },
  "done-askfailed": {
    ok: false,
    text: "Closed as done, but the review request could not be sent.",
  },
  notdone: { ok: true, text: "Saved. The customer was not messaged." },
  badprice: {
    ok: false,
    text: "Nothing was saved: the price must be a number, for example 80 or 80,50.",
  },
  refused: {
    ok: false,
    text: "Nothing was saved: this visit cannot be closed that way.",
  },
  asked: { ok: true, text: "The customer was asked for a review." },
  askrefused: {
    ok: false,
    text: "Nothing was sent: the customer was already asked, already left a review, or the message failed.",
  },
};

function dateTime(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Vilnius",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
const H2 = "font-heading text-lg font-bold";
const MUTED = "text-[var(--pro-muted)]";

export default async function AdminDetailPage({ params, searchParams }: Props) {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  const { id } = await params;
  const {
    reply: replyResult,
    problem: problemParam,
    visit: visitResult,
    closeout: closeoutResult,
  } = await searchParams;
  const problem = isAdminProblem(problemParam) ? problemParam : null;
  const [request] = await db
    .select()
    .from(requests)
    .where(eq(requests.id, id))
    .limit(1);

  if (!request) notFound();

  // Signed-up pros who do this trade, shown first; the rest stay pickable
  // because "nezinau" requests and odd jobs do not map to one trade.
  // The pro already on this visit stays listed even if paused since.
  const availablePros = await db
    .select()
    .from(pros)
    .where(
      request.proId
        ? or(
            inArray(pros.status, ["new", "active"]),
            eq(pros.id, request.proId),
          )
        : inArray(pros.status, ["new", "active"]),
    )
    .orderBy(desc(pros.createdAt));
  const offers = await loadOffersForRequest(request.id);
  const triage = request.aiTriage;
  // Best fit first: same trade, then same area, approved, takes urgent calls.
  // Our own test account is never offered a customer's job.
  const ranked = rankPros(
    availablePros.filter((pro) => !isTestPro(pro)),
    {
      category: request.category,
      areaId: triage?.areaId ?? null,
      urgent: priorityOf(request) === "urgent",
    },
  );
  const matchingPros = ranked.filter((entry) => entry.tradeMatch);
  const otherPros = ranked.filter((entry) => !entry.tradeMatch);
  const suggestedPro = matchingPros[0]?.pro ?? null;
  const isOpen = !isClosed(request.status);
  // "Confirmed" only makes sense once a fixer and a time are on the request.
  const canSetConfirmed = Boolean(
    request.meistrasName && request.arrivalWindow,
  );
  const assignedPro = request.proId
    ? availablePros.find((pro) => pro.id === request.proId)
    : null;

  const category = getCategory(request.category);
  const problems = getProblemLabels(request.category, request.problems);
  const after = await closeoutSummary(request);
  const showCloseout =
    request.status === "confirmed" ||
    request.status === "done" ||
    Boolean(after.closeout || after.review);
  // Closed requests are history: no need to ask the phone about them.
  const texts = isOpen
    ? await recentTexts([request.phone, request.meistrasPhone ?? ""])
    : null;

  return (
    <>
      <AdminBackLink href="/admin" label="Requests" />

      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 pb-4">
        <h1 className="font-heading text-[28px] leading-tight font-bold tracking-[-0.02em] md:text-4xl">
          {request.publicCode}
        </h1>
        <span
          className={cn(
            "pro-pill",
            request.status === "confirmed" && "pro-pill-lime",
            request.status === "reviewing" && "pro-pill-violet",
            request.status === "cancelled" && "pro-pill-muted",
          )}
        >
          {statusLabels[request.status]}
        </span>
        <p className={cn("w-full text-sm md:text-base", MUTED)}>
          {category?.label ?? request.category} · {request.name} ·{" "}
          {request.address}
        </p>
      </header>

      <div className="pro-rise space-y-4">
        {problem && (
          <p role="alert" className="adm-note adm-note-bad">
            {adminProblems[problem]}
          </p>
        )}
        {visitResult === "confirmed" && request.status === "confirmed" && (
          <p role="status" className="adm-note adm-note-ok">
            Visit saved: {request.meistrasName}, {request.arrivalWindow}.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${request.phone}`} className="pro-btn pro-btn-sm">
            Call {request.name}
          </a>
          {request.status === "new" && (
            <form action={adminUpdateStatusAction}>
              <input type="hidden" name="id" value={request.id} />
              <input type="hidden" name="status" value="reviewing" />
              <SubmitButton className="pro-btn pro-btn-sm">
                Start finding a fixer
              </SubmitButton>
            </form>
          )}
          {request.status === "confirmed" && (
            <a href="#closeout" className="pro-btn pro-btn-sm pro-btn-primary">
              Close out the visit
            </a>
          )}
        </div>

        <section id="reply" className={SECTION}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={H2}>AI assistant</h2>
            {triage?.spamLikely ? (
              <span className="pro-pill pro-pill-danger">Looks like spam</span>
            ) : triage ? (
              <span
                className={cn(
                  "pro-pill",
                  triage.priority === "urgent" && "pro-pill-danger",
                )}
              >
                {triage.priority === "urgent"
                  ? "Urgent"
                  : triage.priority === "low"
                    ? "Can wait"
                    : "Normal"}
              </span>
            ) : null}
            {triage?.areaId ? (
              <span className="pro-pill pro-pill-violet">
                {proAreaLabel(triage.areaId)}
              </span>
            ) : null}
          </div>

          {triage ? (
            <div className="mt-3 space-y-2 text-sm">
              <p>{triage.summary}</p>
              {triage.missing.length > 0 && (
                <p>
                  <span className="text-[var(--ink-muted)]">Missing: </span>
                  {triage.missing.join("; ")}
                </p>
              )}
              <p className="adm-note">
                <span className="font-bold text-[var(--pro-violet)]">
                  Next step:{" "}
                </span>
                {triage.nextStep}
              </p>
              {triage.source === "rules" && (
                <p className="text-xs text-[var(--ink-muted)]">
                  AI was not available, so this is a basic check and a standard
                  reply.
                </p>
              )}
            </div>
          ) : (
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              AI has not looked at this request yet.
            </p>
          )}

          {replyResult === "sent" && (
            <p role="status" className="adm-note adm-note-ok mt-4">
              Reply sent to the customer.
            </p>
          )}
          {replyResult === "failed" && (
            <p role="alert" className="adm-note adm-note-bad mt-4">
              The reply was not sent. Email or SMS sending is not set up, or the
              provider refused it. Your text is saved below.
            </p>
          )}

          {isOpen && (
            <form action={adminSendReplyAction} className="mt-4 grid gap-3">
              <input type="hidden" name="id" value={request.id} />
              <div>
                <label className="pro-label" htmlFor="reply-text">
                  Reply to {request.name}
                  {request.replySentAt ? " (already sent once)" : " (draft)"}
                </label>
                <textarea
                  key={request.replyDraft ?? ""}
                  id="reply-text"
                  name="reply"
                  rows={6}
                  required
                  maxLength={1000}
                  defaultValue={request.replyDraft ?? ""}
                  className="pro-input"
                />
                <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
                  Goes by email to {request.email}. Nothing is sent until you
                  tap the button.
                </p>
              </div>
              <label className="adm-check">
                <input type="checkbox" name="sms" />
                Also send as SMS to {request.phone} (costs money)
              </label>
              <SubmitButton className="pro-btn pro-btn-primary">
                {request.replySentAt ? "Send again" : "Send reply"}
              </SubmitButton>
            </form>
          )}

          <form
            action={adminRetriageAction}
            className="mt-3 flex flex-wrap items-center gap-3"
          >
            <input type="hidden" name="id" value={request.id} />
            <SubmitButton className="pro-btn pro-btn-sm pro-btn-quiet">
              {triage ? "Ask AI again" : "Ask AI"}
            </SubmitButton>
            {request.replyDraft && isOpen ? (
              <label className="adm-check">
                <input type="checkbox" name="fresh" />
                and write a new reply
              </label>
            ) : null}
          </form>
        </section>

        <section className={SECTION}>
          <h2 className={H2}>Signed-up fixers for this job</h2>
          {matchingPros.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              No signed-up fixer does this trade yet.{" "}
              <Link className="underline" href="/admin/pros">
                See all fixers
              </Link>
            </p>
          ) : (
            <ul className="mt-3 space-y-3 text-sm">
              {matchingPros.map(({ pro, areaMatch }) => (
                <li key={pro.id}>
                  <Link
                    className="font-medium underline"
                    href={`/admin/pros/${pro.id}`}
                  >
                    {pro.name}
                  </Link>{" "}
                  ·{" "}
                  <a className="underline" href={`tel:${pro.phone}`}>
                    {pro.phone}
                  </a>
                  {areaMatch && triage?.areaId ? (
                    <span className="pro-pill pro-pill-violet ml-2">
                      Works in {proAreaLabel(triage.areaId)}
                    </span>
                  ) : null}
                  <div className="text-[var(--ink-muted)]">
                    {pro.areas.map(proAreaLabel).join(", ")}
                  </div>
                  <div className="text-[var(--ink-muted)]">
                    {pro.availability.map(proAvailabilityLabel).join(", ")}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {offers.length > 0 && (
          <section id="offers" className={SECTION}>
            <h2 className={H2}>Fixers&apos; answers</h2>
            <p className={cn("mt-1 text-sm", MUTED)}>
              A fixer&apos;s yes goes to the customer by itself. When the
              customer accepts, the visit is confirmed and the fixer is told.
            </p>
            <ul className="mt-2 flex flex-col divide-y divide-[var(--pro-line)] text-sm">
              {offers.map(({ offer, pro }) => (
                <li
                  key={offer.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <Link
                    href={`/admin/pros/${pro.id}`}
                    className="pro-link font-bold underline-offset-4 hover:underline"
                  >
                    {pro.name} · {pro.phone}
                  </Link>
                  <span
                    className={cn(
                      "pro-pill",
                      offer.status === "accepted"
                        ? "pro-pill-lime"
                        : "pro-pill-muted",
                    )}
                  >
                    {offer.status === "accepted"
                      ? offer.quote
                        ? `Wants the job · their price: ${offer.quote}`
                        : "Wants the job · no price given"
                      : offer.status === "declined"
                        ? "Declined"
                        : offer.emailed
                          ? "No answer yet"
                          : "Email failed"}
                  </span>
                  {offer.status === "accepted" && (
                    <span className="flex w-full flex-wrap items-center justify-between gap-2">
                      <span className={MUTED}>
                        {offer.customerAnswer === "accepted"
                          ? "Customer accepted this offer"
                          : offer.customerAnswer === "declined"
                            ? "Customer declined this offer"
                            : offer.customerAnswer === "retime"
                              ? "Customer asked for another time, waiting for the fixer to pick an hour"
                              : offer.customerSentAt
                                ? `Sent to the customer (${offer.visitWindow ?? "no time"}), waiting for their answer`
                                : "Not sent to the customer"}
                      </span>
                      {isOpen &&
                        request.status !== "confirmed" &&
                        !offer.customerAnswer && (
                          <form action={adminSendOfferToCustomerAction}>
                            <input type="hidden" name="id" value={request.id} />
                            <input type="hidden" name="proId" value={pro.id} />
                            {offer.customerSentAt && (
                              <input type="hidden" name="again" value="on" />
                            )}
                            <SubmitButton className="pro-btn">
                              {offer.customerSentAt
                                ? "Email it again"
                                : "Send to customer"}
                            </SubmitButton>
                          </form>
                        )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {texts && (
          <section id="texts" className={SECTION}>
            <h2 className={H2}>Texts in the last 24 hours</h2>
            <p className={cn("mt-1 text-sm", MUTED)}>
              What the business phone did with each text. Only
              &quot;Delivered&quot; means it arrived.
            </p>
            <ul className="mt-2 flex flex-col divide-y divide-[var(--pro-line)] text-sm">
              {texts.map(({ phone, texts: list }) => (
                <li key={phone} className="py-2">
                  <span className="font-bold">
                    {phone === request.phone ? "Customer" : "Fixer"} · {phone}
                  </span>
                  {list.length === 0 ? (
                    <span className={cn("ml-2", MUTED)}>no texts</span>
                  ) : (
                    <ul className="mt-1 flex flex-col gap-1">
                      {list.map((text) => (
                        <li key={text.id} className="flex flex-wrap gap-2">
                          <span
                            className={cn(
                              "pro-pill",
                              text.state === "Delivered"
                                ? "pro-pill-lime"
                                : "pro-pill-muted",
                            )}
                          >
                            {text.state}
                          </span>
                          <span className={MUTED}>
                            {text.at
                              ? text.at.toLocaleTimeString("lt-LT", {
                                  timeZone: "Europe/Vilnius",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : ""}
                            {text.error ? ` · ${text.error}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
            {request.status === "confirmed" && assignedPro && (
              <form
                action={adminResendFixerConfirmationAction}
                className="mt-3"
              >
                <input type="hidden" name="id" value={request.id} />
                <SubmitButton className="pro-btn">
                  Text {assignedPro.name} again that the job is theirs
                </SubmitButton>
              </form>
            )}
          </section>
        )}

        {showCloseout && (
          <section id="closeout" className={SECTION}>
            <h2 className={H2}>After the visit</h2>
            {closeoutResult && closeoutNotes[closeoutResult] && (
              <p
                role="status"
                className={cn(
                  "adm-note mt-3",
                  closeoutNotes[closeoutResult].ok
                    ? "adm-note-ok"
                    : "adm-note-bad",
                )}
              >
                {closeoutNotes[closeoutResult].text}
              </p>
            )}
            <ul className="mt-2 space-y-1 text-sm">
              {after.closeout?.askedAt ? (
                <li>
                  <span className={MUTED}>
                    Fixer asked by text if the job is done:{" "}
                  </span>
                  {dateTime(after.closeout.askedAt)}
                  {after.closeout.askCount > 1
                    ? ` (asked ${after.closeout.askCount} times)`
                    : ""}
                </li>
              ) : (
                request.status === "confirmed" && (
                  <li className={MUTED}>
                    The fixer closes the job themselves: on their job link, in
                    their account, or by issuing an invoice for it. Nobody is
                    texted about it.
                  </li>
                )
              )}
              {after.closeout?.outcome && (
                <li>
                  <span className={MUTED}>Outcome: </span>
                  <strong>{outcomeLabels[after.closeout.outcome]}</strong>
                  {after.closeout.via ? ` (by ${after.closeout.via})` : ""}
                  {after.closeout.answeredAt
                    ? `, ${dateTime(after.closeout.answeredAt)}`
                    : ""}
                </li>
              )}
              {after.closeout?.outcome === "done" && (
                <li>
                  <span className={MUTED}>Final price: </span>
                  <strong>
                    {after.closeout.finalPrice != null
                      ? `${after.closeout.finalPrice} €`
                      : "not given"}
                  </strong>
                </li>
              )}
              {request.status === "done" && (
                <li>
                  <span className={MUTED}>Customer asked for a review: </span>
                  {after.closeout?.reviewAskedAt
                    ? dateTime(after.closeout.reviewAskedAt)
                    : "no"}
                </li>
              )}
              {after.closeout?.customerReport && (
                <li className="font-bold text-[var(--pro-danger)]">
                  Customer reported:{" "}
                  {after.closeout.customerReport === "no_show"
                    ? "the fixer did not come"
                    : "the job was not done"}
                  {after.closeout.customerReportAt
                    ? ` (${dateTime(after.closeout.customerReportAt)})`
                    : ""}
                </li>
              )}
            </ul>

            {after.review && (
              <div className="mt-3 rounded-2xl border border-[var(--pro-line)] p-3">
                <p className="text-sm font-bold">
                  Review by {after.review.authorName}:{" "}
                  <span className="text-[var(--pro-lime)]">
                    {"★".repeat(after.review.rating)}
                  </span>
                  {"☆".repeat(5 - after.review.rating)}{" "}
                  <span className={cn("font-normal", MUTED)}>
                    {dateTime(after.review.createdAt)} ·{" "}
                    {after.review.hidden
                      ? "hidden from the site"
                      : "shown on the site"}
                  </span>
                </p>
                {after.review.text && (
                  <p className="mt-1 text-sm whitespace-pre-line">
                    {after.review.text}
                  </p>
                )}
                <form action={adminSetReviewHiddenAction} className="mt-2">
                  <input type="hidden" name="id" value={request.id} />
                  <input
                    type="hidden"
                    name="hidden"
                    value={after.review.hidden ? "0" : "1"}
                  />
                  <SubmitButton className="pro-btn pro-btn-sm">
                    {after.review.hidden
                      ? "Show on the site again"
                      : "Hide from the site"}
                  </SubmitButton>
                </form>
              </div>
            )}

            {request.status === "confirmed" && (
              <form action={adminCloseOutAction} className="mt-4 grid gap-3">
                <input type="hidden" name="id" value={request.id} />
                <div>
                  <label htmlFor="closeout-price" className="pro-label">
                    Final price the customer paid, €
                  </label>
                  <input
                    id="closeout-price"
                    name="price"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="e.g. 80"
                    className="pro-input"
                  />
                </div>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" name="askReview" className="mt-1" />
                  <span>
                    Ask the customer for a review (sends them an email and a
                    text)
                  </span>
                </label>
                <div className="flex flex-wrap gap-2">
                  <SubmitButton
                    name="outcome"
                    value="done"
                    className="pro-btn pro-btn-primary"
                  >
                    Job done
                  </SubmitButton>
                  <SubmitButton
                    name="outcome"
                    value="fixer_no_show"
                    className="pro-btn"
                  >
                    Fixer did not come (back to finding)
                  </SubmitButton>
                  <SubmitButton
                    name="outcome"
                    value="customer_cancelled"
                    className="pro-btn"
                  >
                    Customer cancelled (close, no message)
                  </SubmitButton>
                </div>
              </form>
            )}
            {request.status === "done" &&
              !after.review &&
              !after.closeout?.reviewAskedAt && (
                <form action={adminSendReviewRequestAction} className="mt-3">
                  <input type="hidden" name="id" value={request.id} />
                  <SubmitButton className="pro-btn">
                    Ask the customer for a review (email and text)
                  </SubmitButton>
                </form>
              )}
          </section>
        )}

        <section id="confirm" className={SECTION}>
          <h2 className={H2}>
            {request.status === "confirmed" ? "Change visit" : "Confirm visit"}
          </h2>
          {!isOpen ? (
            <p className={cn("mt-1 text-sm", MUTED)}>
              {request.meistrasName
                ? `Was ${request.meistrasName}${request.arrivalWindow ? `, ${request.arrivalWindow}` : ""}. `
                : ""}
              This request is closed. To book a visit, set the status back to
              Finding fixer below.
            </p>
          ) : (
            <>
              <p className={cn("mt-1 text-sm", MUTED)}>
                The customer gets an SMS and email with the fixer and the
                arrival window. Confirm only after the fixer agreed.
              </p>
              {assignedPro && !fixerIsOn(assignedPro.status) && (
                <p className="adm-note adm-note-warn mt-3">
                  {assignedPro.name} is now {assignedPro.status}. Check they are
                  still coming, or pick someone else.
                </p>
              )}
              <form
                action={adminConfirmVisitAction}
                className="mt-4 grid gap-3"
              >
                <input type="hidden" name="id" value={request.id} />
                <div>
                  <label className="pro-label" htmlFor="proId">
                    Signed-up fixer
                  </label>
                  <select
                    key={request.proId ?? "none"}
                    id="proId"
                    name="proId"
                    defaultValue={request.proId ?? suggestedPro?.id ?? ""}
                    className="pro-input"
                  >
                    <option value="">Not in the list (type below)</option>
                    {matchingPros.length > 0 && (
                      <optgroup label="Does this trade">
                        {matchingPros.map(({ pro }) => (
                          <option key={pro.id} value={pro.id}>
                            {pro.name} · {pro.phone}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {otherPros.length > 0 && (
                      <optgroup label="Other fixers">
                        {otherPros.map(({ pro }) => (
                          <option key={pro.id} value={pro.id}>
                            {pro.name} · {pro.phone}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
                    {suggestedPro && !request.proId
                      ? "The best match is preselected. Call them first; confirm only after they agree."
                      : "Picking a fixer fills in their name and phone for you."}
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="pro-label" htmlFor="meistrasName">
                      Fixer name
                    </label>
                    <input
                      id="meistrasName"
                      name="meistrasName"
                      defaultValue={request.meistrasName ?? ""}
                      placeholder="Tomas"
                      className="pro-input"
                    />
                  </div>
                  <div>
                    <label className="pro-label" htmlFor="meistrasRole">
                      Role
                    </label>
                    <input
                      id="meistrasRole"
                      name="meistrasRole"
                      defaultValue={
                        request.meistrasRole ?? category?.label ?? ""
                      }
                      placeholder="Electrician"
                      className="pro-input"
                    />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="pro-label" htmlFor="arrivalWindow">
                      Arrival window *
                    </label>
                    <input
                      id="arrivalWindow"
                      name="arrivalWindow"
                      required
                      defaultValue={request.arrivalWindow ?? ""}
                      placeholder="Today 14:00–16:00"
                      className="pro-input"
                    />
                  </div>
                  <div>
                    <label className="pro-label" htmlFor="meistrasPhone">
                      Fixer phone
                    </label>
                    <input
                      id="meistrasPhone"
                      name="meistrasPhone"
                      defaultValue={request.meistrasPhone ?? ""}
                      placeholder="+370..."
                      className="pro-input"
                    />
                  </div>
                </div>
                <div>
                  <label className="pro-label" htmlFor="meistrasNote">
                    Note to customer
                  </label>
                  <textarea
                    id="meistrasNote"
                    name="meistrasNote"
                    rows={2}
                    defaultValue={request.meistrasNote ?? ""}
                    className="pro-input"
                  />
                </div>
                {request.status === "confirmed" ? (
                  <>
                    <label className="adm-check">
                      <input type="checkbox" name="renotify" defaultChecked />
                      Tell the customer about the change (SMS and email)
                    </label>
                    <SubmitButton className="pro-btn pro-btn-primary">
                      Save visit
                    </SubmitButton>
                  </>
                ) : (
                  <SubmitButton className="pro-btn pro-btn-primary">
                    Confirm and notify customer
                  </SubmitButton>
                )}
              </form>
            </>
          )}
        </section>

        <section className={SECTION}>
          <h2 className={H2}>Request</h2>
          <dl className="adm-dl mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[var(--ink-muted)]">Service</dt>
              <dd>{category?.label ?? request.category}</dd>
            </div>
            <div>
              <dt className="text-[var(--ink-muted)]">Urgency</dt>
              <dd>{request.urgency}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[var(--ink-muted)]">Problems</dt>
              <dd>{problems.join(", ")}</dd>
            </div>
            {request.description && (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Description</dt>
                <dd>{request.description}</dd>
              </div>
            )}
            <div>
              <dt className="text-[var(--ink-muted)]">Address</dt>
              <dd>
                {request.address}, {request.city}
              </dd>
            </div>
            {request.entranceCode ? (
              <div>
                <dt className="text-[var(--ink-muted)]">Entrance code</dt>
                <dd>{request.entranceCode}</dd>
              </div>
            ) : null}
            {request.entryInstructions ? (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Entry instructions</dt>
                <dd>{request.entryInstructions}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[var(--ink-muted)]">Preferred time</dt>
              <dd>
                {[
                  request.preferredDate,
                  request.preferredTimeWindow === "custom"
                    ? `${request.timeFrom ?? ""}–${request.timeTo ?? ""}`
                    : request.preferredTimeWindow,
                ]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </dd>
            </div>
            {(request.estimatedPriceFrom != null ||
              request.estimatedDurationFrom != null) && (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">
                  Estimate (prediction)
                </dt>
                <dd>
                  {[
                    request.estimatedPriceFrom != null
                      ? `€${request.estimatedPriceFrom}${
                          request.estimatedPriceTo
                            ? `–${request.estimatedPriceTo}`
                            : "+"
                        }`
                      : null,
                    request.estimatedDurationFrom != null
                      ? `~${request.estimatedDurationFrom}${
                          request.estimatedDurationTo
                            ? `–${request.estimatedDurationTo}`
                            : ""
                        } ${request.estimatedDurationUnit ?? "h"}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </dd>
                {request.aiSummaryLt || request.aiSummary ? (
                  <dd className="mt-1 text-[var(--ink-muted)]">
                    AI: {request.aiSummaryLt ?? request.aiSummary}
                  </dd>
                ) : null}
              </div>
            )}
            {request.aiFacts?.length ? (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Interview</dt>
                <dd className="mt-1 grid gap-1">
                  {request.aiFacts.map((fact) => (
                    <div key={fact.key} className="flex flex-wrap gap-x-2">
                      <span className="text-[var(--ink-muted)]">
                        {fact.label}:
                      </span>
                      <span className="font-medium">{fact.value}</span>
                    </div>
                  ))}
                </dd>
              </div>
            ) : null}
            {request.imageUrls?.length ? (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Photos</dt>
                <dd className="mt-2 flex flex-wrap gap-2">
                  {request.imageUrls.map((url) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="block size-16 overflow-hidden rounded-lg border border-[var(--line)]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt=""
                        className="size-full object-cover"
                      />
                    </a>
                  ))}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[var(--ink-muted)]">Name</dt>
              <dd>{request.name}</dd>
            </div>
            <div>
              <dt className="text-[var(--ink-muted)]">Phone</dt>
              <dd>
                <a className="underline" href={`tel:${request.phone}`}>
                  {request.phone}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-[var(--ink-muted)]">Email</dt>
              <dd>
                <a className="underline" href={`mailto:${request.email}`}>
                  {request.email}
                </a>
              </dd>
            </div>
            {request.note && (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Note</dt>
                <dd>{request.note}</dd>
              </div>
            )}
            <div>
              <dt className="text-[var(--ink-muted)]">Customer language</dt>
              <dd>{request.locale}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[var(--ink-muted)]">Came from</dt>
              <dd>
                {attributionLabel(request)}
                {request.referrerHost ? ` · via ${request.referrerHost}` : ""}
                {request.landingPath
                  ? ` · landed on ${readablePath(request.landingPath)}`
                  : ""}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-[var(--ink-muted)]">
            Status link:{" "}
            <Link
              className="underline"
              href={`/uzklausa/${request.publicCode}`}
            >
              /uzklausa/{request.publicCode}
            </Link>
          </p>
        </section>

        <section id="status-notes" className={SECTION}>
          <h2 className={H2}>Status and notes</h2>
          <form action={adminUpdateStatusAction} className="mt-4 grid gap-3">
            <input type="hidden" name="id" value={request.id} />
            <div>
              <label className="pro-label" htmlFor="status">
                Status
              </label>
              {/* key: React resets the form after the action and would
                  otherwise show the pre-save option. */}
              <select
                key={request.status}
                id="status"
                name="status"
                defaultValue={request.status}
                className="pro-input"
              >
                {Object.entries(statusLabels)
                  .filter(([value]) => value !== "confirmed" || canSetConfirmed)
                  .map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
              </select>
              <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
                {request.status === "confirmed"
                  ? "Moving a confirmed visit back to New or Finding fixer removes the fixer and the time. The customer is not told, so call them."
                  : canSetConfirmed
                    ? "Nothing here messages the customer, except cancelling."
                    : "To confirm, use Confirm visit above. Nothing here messages the customer, except cancelling."}
              </p>
            </div>
            <div>
              <label className="pro-label" htmlFor="adminNotes">
                Admin notes
              </label>
              <textarea
                key={request.adminNotes ?? ""}
                id="adminNotes"
                name="adminNotes"
                rows={4}
                defaultValue={request.adminNotes ?? ""}
                className="pro-input"
              />
            </div>
            <div>
              <label className="pro-label" htmlFor="cancelReason">
                Cancel reason (the customer sees it)
              </label>
              <input
                id="cancelReason"
                name="cancelReason"
                defaultValue={request.cancelReason ?? ""}
                placeholder="If cancelling"
                className="pro-input"
              />
            </div>
            <label className="adm-check">
              <input type="checkbox" name="quiet" />
              If cancelling, do not email or text the customer
            </label>
            <SubmitButton className="pro-btn">Update status</SubmitButton>
          </form>
        </section>
      </div>
    </>
  );
}
