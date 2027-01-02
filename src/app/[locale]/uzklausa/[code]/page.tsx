import { customerCancelReason } from "@/lib/admin-rules";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { quoteForRequest } from "@/lib/pro/offers";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { db } from "@/db";
import { requests } from "@/db/schema";
import { getCategory } from "@/config/catalog";
import { formatDurationBand, formatPriceBand } from "@/lib/estimates";
import { getBandLabels } from "@/lib/band-labels";
import { getJobFactTranslator } from "@/lib/job-fact-messages";
import { GoogleAdsLeadConversion } from "@/components/analytics/google-ads-lead-conversion";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { CancelForm } from "@/components/status/cancel-form";
import { OfferCard } from "@/components/status/offer-card";
import {
  ReportProblem,
  ReviewForm,
  StarRow,
} from "@/components/status/review-form";
import { loadCustomerAftercare } from "@/lib/closeout/service";
import { reviewAuthorName } from "@/lib/closeout/texts";
import {
  customerAwaitsNewTime,
  loadCustomerOffers,
} from "@/lib/pro/customer-offers";
import { loadCustomerVisitChange } from "@/lib/pro/visit-changes";
import { VisitChangeCard } from "@/components/status/visit-change-card";
import { todayKey } from "@/lib/pro/time";
import { Badge } from "@/components/ui/badge";
import { localePath } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale; code: string }>;
  searchParams: Promise<{ submitted?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, code } = await params;
  const t = await getTranslations({ locale, namespace: "meta.status" });
  const canonical = localePath(locale, {
    pathname: "/uzklausa/[code]",
    params: { code },
  });

  return {
    title: t("title"),
    description: t("description"),
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
        noimageindex: true,
      },
    },
    // Override layout home canonical/hreflang — status pages are private.
    alternates: {
      canonical,
      languages: {},
    },
  };
}

export default async function StatusPage({ params, searchParams }: Props) {
  const { locale, code } = await params;
  const { submitted } = await searchParams;
  const [request] = await db
    .select()
    .from(requests)
    .where(eq(requests.publicCode, code))
    .limit(1);

  if (!request) notFound();
  const quote =
    request.status === "confirmed" ? await quoteForRequest(request) : null;

  const offers = await loadCustomerOffers(request);
  const awaitsNewTime =
    offers.length === 0 && (await customerAwaitsNewTime(request));

  const aftercare = await loadCustomerAftercare(request);
  const visitChange = await loadCustomerVisitChange(request);

  const t = await getTranslations({ locale, namespace: "status" });
  const tHome = await getTranslations({ locale, namespace: "home.reviews" });
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });

  const category = getCategory(request.category);
  const categoryLabel = category
    ? tCatalog(`categories.${category.id}.label`)
    : request.category;
  const problems = request.problems.map((id) =>
    category?.problems.some((p) => p.id === id)
      ? tCatalog(`problems.${request.category}.${id}`)
      : id,
  );
  const urgency = tCatalog(`urgency.${request.urgency}.label`);
  const timeWindow =
    request.preferredTimeWindow === "custom" &&
    request.timeFrom &&
    request.timeTo
      ? `${request.timeFrom}–${request.timeTo}`
      : request.preferredTimeWindow
        ? tCatalog.has(`timeWindows.${request.preferredTimeWindow}`)
          ? tCatalog(`timeWindows.${request.preferredTimeWindow}`)
          : request.preferredTimeWindow
        : null;
  const statusLabel = tCatalog(`statuses.${request.status}`);
  const canCancel = request.status !== "cancelled" && request.status !== "done";
  const bands = await getBandLabels(locale);
  const factText = await getJobFactTranslator(locale);
  const estimatePrice = formatPriceBand(
    request.estimatedPriceFrom ?? undefined,
    request.estimatedPriceTo ?? undefined,
    bands,
  );
  const estimateDuration = formatDurationBand(
    request.estimatedDurationFrom ?? undefined,
    request.estimatedDurationTo ?? undefined,
    (request.estimatedDurationUnit as "hours" | "days" | undefined) ??
      undefined,
    bands,
  );

  return (
    <div className="flex min-h-full flex-col">
      {submitted === "1" ? (
        <GoogleAdsLeadConversion code={request.publicCode} />
      ) : null}
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
        <PageEnter>
          <div className="site-dark page-band -mt-10 pb-8 pt-8 sm:pt-10">
            <p className="text-sm font-medium uppercase tracking-[0.14em] text-[var(--pine)]">
              {t("kicker")}
            </p>
            <h1 className="mt-2 font-heading text-3xl font-extrabold tracking-tight text-[var(--ink)]">
              {statusLabel}
            </h1>
            <p className="mt-2 text-[var(--ink-muted)]">
              {t("codeLabel")}{" "}
              <span className="font-medium text-[var(--ink)]">
                {request.publicCode}
              </span>
            </p>
          </div>

          <div className="mt-8 space-y-4">
            {request.status === "confirmed" && (
              <div className="rounded-xl border border-[var(--pine)]/30 bg-[var(--pine-soft)] p-5 sm:p-6">
                <p className="text-sm font-medium text-[var(--pine)]">
                  {t("visitConfirmed")}
                </p>
                <p className="mt-2 font-heading text-xl font-extrabold text-[var(--ink)]">
                  {request.meistrasRole || categoryLabel} {request.meistrasName}
                </p>
                <p className="mt-1 text-[var(--ink)]">
                  {t("arrives")} <strong>{request.arrivalWindow}</strong>
                </p>
                {request.meistrasPhone && (
                  <p className="mt-1 text-sm text-[var(--ink-muted)]">
                    {t("phoneShort")} {request.meistrasPhone}
                  </p>
                )}
                {quote && (
                  <p className="mt-1 text-[var(--ink)]">
                    {t("price")} <strong>{quote}</strong>
                  </p>
                )}
                {request.meistrasNote && (
                  <p className="mt-3 text-sm text-[var(--ink-muted)]">
                    {request.meistrasNote}
                  </p>
                )}
              </div>
            )}

            {visitChange && (
              <VisitChangeCard
                publicCode={request.publicCode}
                change={visitChange}
                who={request.meistrasName}
              />
            )}

            {request.status === "confirmed" && aftercare.canReport && (
              <ReportProblem
                publicCode={request.publicCode}
                kinds={["no_show"]}
              />
            )}
            {request.status === "confirmed" && aftercare.reported && (
              <p className="text-sm font-medium text-[var(--ink)]">
                {t("reportSent")}
              </p>
            )}

            {request.status === "done" && (
              <>
                {aftercare.review ? (
                  <div className="rounded-xl border border-[var(--pine)]/30 bg-[var(--pine-soft)] p-5 sm:p-6">
                    <p className="text-sm font-medium text-[var(--pine)]">
                      {t("reviewThanks")}
                    </p>
                    <p className="mt-2 text-sm text-[var(--ink-muted)]">
                      {t("reviewYours")}
                    </p>
                    <StarRow
                      className="mt-1"
                      rating={aftercare.review.rating}
                      label={tHome("starsLabel", {
                        rating: aftercare.review.rating,
                      })}
                    />
                    {aftercare.review.text && (
                      <p className="mt-2 whitespace-pre-line text-[var(--ink)]">
                        {aftercare.review.text}
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                      <p className="text-[var(--ink)]">{t("doneText")}</p>
                    </div>
                    {aftercare.canReview && (
                      <ReviewForm
                        publicCode={request.publicCode}
                        who={request.meistrasName}
                        authorName={reviewAuthorName(request.name)}
                      />
                    )}
                  </>
                )}
                {aftercare.canReport && (
                  <ReportProblem
                    publicCode={request.publicCode}
                    kinds={["not_done", "no_show"]}
                  />
                )}
                {aftercare.reported && (
                  <p className="text-sm font-medium text-[var(--ink)]">
                    {t("reportSent")}
                  </p>
                )}
              </>
            )}

            {offers.length > 0 && (
              <section className="space-y-3">
                <p className="text-sm font-medium text-[var(--pine)]">
                  {t(offers.length > 1 ? "offersKicker" : "offerKicker")}
                </p>
                {offers.map((offer) => (
                  <OfferCard
                    key={offer.id}
                    publicCode={request.publicCode}
                    offer={offer}
                    wishDate={request.preferredDate}
                    today={todayKey()}
                  />
                ))}
                <p className="text-sm text-[var(--ink-muted)]">
                  {t("offerHint")}
                </p>
              </section>
            )}

            {(request.status === "new" || request.status === "reviewing") &&
              offers.length === 0 && (
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  {awaitsNewTime ? (
                    <p className="text-[var(--ink)]">{t("otherTimeAsked")}</p>
                  ) : (
                    <>
                      <p className="text-[var(--ink)]">{t("acceptedText")}</p>
                      <p className="mt-2 text-sm text-[var(--ink-muted)]">
                        {t("acceptedHint")}
                      </p>
                    </>
                  )}
                </div>
              )}

            {request.status === "cancelled" && (
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <p className="text-[var(--ink)]">{t("cancelledText")}</p>
                {customerCancelReason(request.cancelReason) && (
                  <p className="mt-1 text-sm text-[var(--ink-muted)]">
                    {t("cancelReason", {
                      reason: customerCancelReason(request.cancelReason) ?? "",
                    })}
                  </p>
                )}
              </div>
            )}

            <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{categoryLabel}</Badge>
                <Badge variant="outline">{urgency}</Badge>
              </div>
              <ul className="mt-4 space-y-1 text-sm text-[var(--ink)]">
                {problems.map((p) => (
                  <li key={p}>• {p}</li>
                ))}
              </ul>
              {request.description && (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">
                  {request.description}
                </p>
              )}
              <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-[var(--ink-muted)]">
                    {t("addressLabel")}
                  </dt>
                  <dd className="font-medium">
                    {request.address}, {request.city}
                  </dd>
                </div>
                {request.entranceCode ? (
                  <div>
                    <dt className="text-[var(--ink-muted)]">
                      {t("entranceLabel")}
                    </dt>
                    <dd className="font-medium">{request.entranceCode}</dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-[var(--ink-muted)]">
                    {t("preferredTimeLabel")}
                  </dt>
                  <dd className="font-medium">
                    {[request.preferredDate, timeWindow]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </dd>
                </div>
                {(estimatePrice || estimateDuration) && (
                  <div className="sm:col-span-2">
                    <dt className="text-[var(--ink-muted)]">
                      {t("estimateLabel")}
                    </dt>
                    <dd className="font-medium">
                      {[estimatePrice, estimateDuration]
                        .filter(Boolean)
                        .join(" · ")}
                    </dd>
                    <dd className="mt-1 text-xs text-[var(--ink-muted)]">
                      {t("estimateDisclaimer")}
                    </dd>
                  </div>
                )}
                {request.aiSummary ? (
                  <div className="sm:col-span-2">
                    <dt className="text-[var(--ink-muted)]">
                      {t("briefLabel")}
                    </dt>
                    <dd className="font-medium">{request.aiSummary}</dd>
                  </div>
                ) : null}
                {request.aiFacts?.length ? (
                  <div className="sm:col-span-2">
                    <dt className="text-[var(--ink-muted)]">
                      {t("factsLabel")}
                    </dt>
                    <dd className="mt-1 grid gap-1">
                      {request.aiFacts.map((fact) => (
                        <div key={fact.key} className="flex flex-wrap gap-x-2">
                          <span className="text-[var(--ink-muted)]">
                            {factText.storedLabel(
                              request.category,
                              fact.key,
                              fact.label,
                              { withProblem: request.problems.length > 1 },
                            )}
                            :
                          </span>
                          <span className="font-medium">{fact.value}</span>
                        </div>
                      ))}
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-[var(--ink-muted)]">
                    {t("contactLabel")}
                  </dt>
                  <dd className="font-medium">{request.name}</dd>
                </div>
                <div>
                  <dt className="text-[var(--ink-muted)]">{t("phoneLabel")}</dt>
                  <dd className="font-medium">{request.phone}</dd>
                </div>
                {request.note && (
                  <div className="sm:col-span-2">
                    <dt className="text-[var(--ink-muted)]">
                      {t("noteLabel")}
                    </dt>
                    <dd className="font-medium">{request.note}</dd>
                  </div>
                )}
              </dl>
            </div>

            {canCancel && (
              <div className="pt-2">
                {request.status === "confirmed" && (
                  <p className="mb-3 text-sm text-[var(--ink-muted)]">
                    {t("cancelWarning")}
                  </p>
                )}
                <CancelForm publicCode={request.publicCode} />
              </div>
            )}
          </div>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
