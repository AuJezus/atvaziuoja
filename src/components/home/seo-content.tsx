import { ArrowUpRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { categories } from "@/config/catalog";
import { categorySlug } from "@/config/category-slugs";
import { categoryIcons } from "@/config/category-icons";
import { popularJobs } from "@/config/popular-jobs";
import { Reveal } from "@/components/layout/reveal";
import { problemHref } from "@/lib/service-hrefs";
import { formatPriceBand, intlLocale } from "@/lib/estimates";

export function SeoContent() {
  const t = useTranslations("home");
  const tCatalog = useTranslations("catalog");
  const tNames = useTranslations("serviceNames");
  const locale = useLocale() as Locale;
  const services = categories.filter((category) => category.id !== "nezinau");
  const faqKeys = ["1", "2", "3", "4"] as const;
  const tBands = useTranslations("bands");
  const bands = {
    locale: intlLocale(locale),
    from: tBands("from"),
    hoursShort: tBands("hoursShort"),
    daysShort: tBands("daysShort"),
  };
  const fromPrice = (problems: { priceFrom?: number }[]) => {
    const prices = problems.flatMap((p) =>
      p.priceFrom == null ? [] : [p.priceFrom],
    );
    return prices.length
      ? formatPriceBand(Math.min(...prices), undefined, bands)
      : null;
  };

  return (
    <>
      <section className="border-t border-[var(--line)] bg-[var(--surface)] px-4 py-20 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <Reveal className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[0.12em] text-[var(--pine)]">
              {t("services.kicker")}
            </p>
            <h2 className="mt-2 font-heading text-4xl font-extrabold leading-none tracking-[-0.02em] text-[var(--ink)] sm:text-5xl">
              {t("services.title")}
            </h2>
            <p className="mt-3 leading-relaxed text-[var(--ink-muted)]">
              {t("services.lead")}
            </p>
          </Reveal>
          <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => {
              const Icon = categoryIcons[service.id as keyof typeof categoryIcons];

              return (
                <Reveal
                  key={service.id}
                  delay={(index % 3) * 0.08}
                  className="h-full"
                >
                  <Link
                    href={{
                      pathname: "/paslaugos/[category]",
                      params: { category: categorySlug(service.id, locale) },
                    }}
                    className="group block h-full rounded-lg border border-[var(--line)] bg-white p-5 transition-colors duration-200 hover:border-[var(--ink)]"
                  >
                    <div className="flex items-start justify-between">
                      <Icon
                        className="size-7 text-[var(--pine)]"
                        strokeWidth={1.8}
                      />
                      <ArrowUpRight className="size-5 text-[var(--ink-muted)] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--pine)]" />
                    </div>
                    <h3 className="mt-5 font-semibold text-[var(--ink)]">
                      {tNames(service.id)}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--ink-muted)]">
                      {tCatalog(`categories.${service.id}.description`)}
                    </p>
                    {fromPrice(service.problems) ? (
                      <p className="mt-4 font-heading text-xl font-extrabold text-[var(--ink)]">
                        {fromPrice(service.problems)}
                      </p>
                    ) : null}
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-[var(--line)] bg-[var(--background)] px-4 py-20 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <Reveal className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[0.12em] text-[var(--pine)]">
              {t("popularJobs.kicker")}
            </p>
            <h2 className="mt-2 font-heading text-4xl font-extrabold leading-none tracking-[-0.02em] text-[var(--ink)] sm:text-5xl">
              {t("popularJobs.title")}
            </h2>
            <p className="mt-3 leading-relaxed text-[var(--ink-muted)]">
              {t("popularJobs.lead")}
            </p>
          </Reveal>
          <ul className="mt-9 flex flex-wrap gap-3">
            {popularJobs.map((job, index) => (
              <Reveal key={`${job.categoryId}.${job.problemId}`} delay={(index % 5) * 0.05}>
                <li>
                  <Link
                    href={problemHref(job.categoryId, job.problemId, locale)}
                    className="inline-block rounded-lg border border-[var(--line)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
                  >
                    {tCatalog(`problems.${job.categoryId}.${job.problemId}`)}
                  </Link>
                </li>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-[var(--line)] bg-[var(--surface)] px-4 py-20 sm:px-6 lg:px-10">
        <Reveal className="mx-auto max-w-3xl">
          <h2 className="font-heading text-4xl font-extrabold leading-none tracking-[-0.02em] text-[var(--ink)] sm:text-5xl">
            {t("faq.title")}
          </h2>
          <div className="mt-7 divide-y divide-[var(--line)]">
            {faqKeys.map((n) => (
              <details key={n} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-medium text-[var(--ink)] [&::-webkit-details-marker]:hidden">
                  {t(`faq.q${n}`)}
                  <span
                    aria-hidden
                    className="text-xl text-[var(--pine)] transition group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="max-w-2xl pb-5 leading-relaxed text-[var(--ink-muted)]">
                  {t(`faq.a${n}`)}
                </p>
              </details>
            ))}
          </div>
        </Reveal>
      </section>
    </>
  );
}
