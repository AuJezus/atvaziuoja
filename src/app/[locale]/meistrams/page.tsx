import type { Metadata } from "next";
import { BadgePercent, ClipboardList, Wallet } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";
import { ProSignupForm } from "@/components/pros/pro-signup-form";
import {
  absoluteUrl,
  breadcrumbList,
  createPageMetadata,
  localePath,
} from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale }>;
};

const FORM_ID = "registracija";

const benefits = [
  { key: "b1", Icon: Wallet },
  { key: "b2", Icon: ClipboardList },
  { key: "b3", Icon: BadgePercent },
] as const;
const steps = ["s1", "s2", "s3"] as const;
const faqs = [1, 2, 3, 4] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.meistrams" });

  return createPageMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/meistrams",
  });
}

export default async function MeistramsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "pros" });
  const tHub = await getTranslations({ locale, namespace: "servicesHub" });

  const pageUrl = absoluteUrl(localePath(locale, "/meistrams"));

  const structuredData = [
    breadcrumbList([
      {
        name: tHub("breadcrumbHome"),
        url: absoluteUrl(localePath(locale, "/")),
      },
      { name: t("kicker"), url: pageUrl },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((n) => ({
        "@type": "Question",
        name: t(`faq.q${n}`),
        acceptedAnswer: { "@type": "Answer", text: t(`faq.a${n}`) },
      })),
    },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main className="flex-1">
        <PageEnter>
          <section className="mx-auto w-full max-w-3xl px-4 pb-14 pt-10 text-center sm:px-6 sm:pt-16">
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--pine)]">
              {t("kicker")}
            </p>
            <h1 className="mt-3 text-balance font-heading text-4xl font-semibold tracking-tight text-[var(--ink)] sm:text-5xl">
              {t("title")}
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-[var(--ink-muted)]">
              {t("lead")}
            </p>
            <Button asChild size="lg" className="mt-8 h-12 rounded-full px-7 text-base">
              <a href={`#${FORM_ID}`}>{t("heroCta")}</a>
            </Button>
            <p className="mt-3 text-sm text-[var(--ink-muted)]">
              {t("heroNote")}
            </p>
          </section>

          <section
            aria-labelledby="pros-benefits"
            className="border-y border-[var(--line)] bg-[var(--surface)] px-4 py-14 sm:px-6"
          >
            <div className="mx-auto max-w-5xl">
              <h2
                id="pros-benefits"
                className="text-center font-heading text-3xl font-semibold tracking-tight text-[var(--ink)]"
              >
                {t("benefits.title")}
              </h2>
              <ul className="mt-8 grid gap-4 md:grid-cols-3">
                {benefits.map(({ key, Icon }) => (
                  <li
                    key={key}
                    className="rounded-3xl border border-[var(--line)] bg-white p-6"
                  >
                    <span className="grid size-11 place-items-center rounded-2xl bg-[var(--pine-soft)] text-[var(--pine)]">
                      <Icon className="size-5" strokeWidth={1.9} />
                    </span>
                    <h3 className="mt-5 text-lg font-semibold text-[var(--ink)]">
                      {t(`benefits.${key}Title`)}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {t(`benefits.${key}Text`)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section
            aria-labelledby="pros-steps"
            className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6"
          >
            <h2
              id="pros-steps"
              className="text-center font-heading text-3xl font-semibold tracking-tight text-[var(--ink)]"
            >
              {t("steps.title")}
            </h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {steps.map((key, index) => (
                <li key={key} className="flex gap-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--pine)] font-heading text-sm font-semibold text-white">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="font-semibold text-[var(--ink)]">
                      {t(`steps.${key}Title`)}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {t(`steps.${key}Text`)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section
            id={FORM_ID}
            aria-labelledby="pros-form"
            className="scroll-mt-6 border-y border-[var(--line)] bg-[var(--surface)] px-4 py-14 sm:px-6"
          >
            <div className="mx-auto max-w-2xl">
              <h2
                id="pros-form"
                className="font-heading text-3xl font-semibold tracking-tight text-[var(--ink)]"
              >
                {t("form.title")}
              </h2>
              <p className="mb-6 mt-2 text-[var(--ink-muted)]">
                {t("form.lead")}
              </p>
              <ProSignupForm />
            </div>
          </section>

          <section
            aria-labelledby="pros-faq"
            className="mx-auto w-full max-w-2xl px-4 py-14 sm:px-6"
          >
            <h2
              id="pros-faq"
              className="font-heading text-3xl font-semibold tracking-tight text-[var(--ink)]"
            >
              {t("faq.title")}
            </h2>
            <dl className="mt-6 space-y-6">
              {faqs.map((n) => (
                <div key={n}>
                  <dt className="font-semibold text-[var(--ink)]">
                    {t(`faq.q${n}`)}
                  </dt>
                  <dd className="mt-1 leading-relaxed text-[var(--ink-muted)]">
                    {t(`faq.a${n}`)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
