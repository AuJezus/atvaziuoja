import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { categories } from "@/config/catalog";
import { categorySlug } from "@/config/category-slugs";
import { PARTNER_EMAIL, partnersCopy } from "@/config/partners-page";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";
import {
  absoluteUrl,
  breadcrumbList,
  createPageMetadata,
  localePath,
} from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const copy = partnersCopy[locale];

  return createPageMetadata({
    locale,
    title: copy.metaTitle,
    description: copy.metaDescription,
    path: "/partneriams",
  });
}

export default async function PartnersPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const copy = partnersCopy[locale];
  const tHub = await getTranslations({ locale, namespace: "servicesHub" });
  const tNames = await getTranslations({ locale, namespace: "serviceNames" });
  const services = categories.filter((category) => category.id !== "nezinau");
  const mailto = `mailto:${PARTNER_EMAIL}?subject=${encodeURIComponent(copy.contactSubject)}`;

  const structuredData = [
    breadcrumbList([
      {
        name: tHub("breadcrumbHome"),
        url: absoluteUrl(localePath(locale, "/")),
      },
      {
        name: copy.breadcrumb,
        url: absoluteUrl(localePath(locale, "/partneriams")),
      },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: copy.faq.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <PageEnter>
          <div className="site-dark page-band -mt-12 mb-10 pb-10 pt-8 sm:pb-12 sm:pt-12">
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
              {copy.title}
            </h1>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-[var(--ink-muted)]">
              {copy.lead}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild className="h-13 rounded-lg px-7 text-base font-bold max-sm:w-full">
                <Link prefetch={false} href="/uzklausa">
                  {copy.cta}
                </Link>
              </Button>
              <a
                href={mailto}
                className="inline-flex h-13 items-center justify-center rounded-lg border border-[var(--line)] px-6 text-base font-bold text-[var(--ink)] hover:border-[var(--ink)] max-sm:w-full"
              >
                {copy.contactCta}
              </a>
            </div>
            <p className="mt-3 text-sm text-[var(--ink-muted)]">{copy.ctaNote}</p>
          </div>

          <section className="mt-12">
            <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
              {copy.whoTitle}
            </h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2">
              {copy.who.map((item) => (
                <li
                  key={item.title}
                  className="rounded-lg border border-[var(--line)] bg-white p-5"
                >
                  <h3 className="font-bold text-[var(--ink)]">{item.title}</h3>
                  <p className="mt-2 leading-relaxed text-[var(--ink-muted)]">
                    {item.text}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-12">
            <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
              {copy.howTitle}
            </h2>
            <ol className="mt-4 space-y-5">
              {copy.how.map((point, index) => (
                <li key={point.title} className="flex gap-4">
                  <span
                    aria-hidden
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--night)] font-bold text-[var(--hivis)]"
                  >
                    {index + 1}
                  </span>
                  <div>
                    <strong className="text-[var(--ink)]">{point.title}</strong>
                    <p className="mt-1 leading-relaxed text-[var(--ink-muted)]">
                      {point.text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-12">
            <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
              {copy.servicesTitle}
            </h2>
            <ul className="mt-4 grid gap-x-6 sm:grid-cols-2">
              {services.map((service) => (
                <li key={service.id}>
                  <Link
                    href={{
                      pathname: "/paslaugos/[category]",
                      params: { category: categorySlug(service.id, locale) },
                    }}
                    className="inline-block py-2 text-[var(--pine)] underline-offset-4 hover:underline"
                  >
                    {tNames(service.id)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-12">
            <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
              {copy.faqTitle}
            </h2>
            <div className="mt-4 divide-y divide-[var(--line)]">
              {copy.faq.map((item) => (
                <details key={item.question} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium text-[var(--ink)] [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <span
                      aria-hidden
                      className="text-xl text-[var(--pine)] transition group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="max-w-2xl pb-5 leading-relaxed text-[var(--ink-muted)]">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>

          <section className="mt-12 rounded-lg bg-[var(--night)] p-6 text-white sm:p-8">
            <h2 className="font-heading text-2xl font-extrabold">
              {copy.contactTitle}
            </h2>
            <p className="mt-2 max-w-2xl leading-relaxed text-[var(--night-muted)]">
              {copy.contactText}
            </p>
            <a
              href={mailto}
              className="mt-4 inline-block font-bold text-[var(--hivis)] underline-offset-4 hover:underline"
            >
              {PARTNER_EMAIL}
            </a>
          </section>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
