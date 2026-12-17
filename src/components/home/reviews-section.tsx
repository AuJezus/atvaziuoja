import { getLocale, getTranslations } from "next-intl/server";
import { Reveal } from "@/components/layout/reveal";
import { StarRow } from "@/components/status/review-form";
import { getCategory } from "@/config/catalog";
import { loadPublicReviews } from "@/lib/closeout/service";

const dateLocales: Record<string, string> = {
  lt: "lt-LT",
  en: "en-GB",
  ru: "ru-RU",
};

/**
 * Customer reviews on the home page. Every one was written by the customer
 * of a job closed as done; with none yet, the section is not rendered at
 * all, so the page never shows an empty or invented testimonial.
 */
export async function ReviewsSection() {
  const { reviews, count, average } = await loadPublicReviews(6);
  if (count === 0 || average === null) return null;

  const locale = await getLocale();
  const t = await getTranslations("home.reviews");
  const tCatalog = await getTranslations("catalog");
  const month = new Intl.DateTimeFormat(dateLocales[locale] ?? "lt-LT", {
    timeZone: "Europe/Vilnius",
    month: "long",
    year: "numeric",
  });
  const average1 = average.toLocaleString(dateLocales[locale] ?? "lt-LT", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  return (
    <section
      id="atsiliepimai"
      className="bg-[var(--surface)] px-4 py-20 sm:px-6 lg:px-10 lg:py-24"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal className="max-w-3xl">
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-[var(--pine)]">
            {t("kicker")}
          </p>
          <h2 className="mt-3 font-heading text-4xl font-extrabold leading-none tracking-[-0.02em] text-[var(--ink)] sm:text-6xl">
            {t("title")}
          </h2>
          <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-bold text-[var(--ink)]">
            <StarRow
              rating={Math.round(average)}
              label={t("starsLabel", { rating: average1 })}
            />
            <span>{t("average", { average: average1 })}</span>
            <span className="font-medium text-[var(--ink-muted)]">
              {t("count", { count })}
            </span>
          </p>
          <p className="mt-3 text-[var(--ink-muted)]">{t("lead")}</p>
        </Reveal>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reviews.map((review, index) => (
            <li key={review.id}>
              <Reveal
                delay={0.05 + index * 0.05}
                className="flex h-full flex-col rounded-xl border border-[var(--line)] bg-[var(--background)] p-5"
              >
                <StarRow
                  rating={review.rating}
                  label={t("starsLabel", { rating: review.rating })}
                />
                {review.text && (
                  <blockquote className="mt-3 whitespace-pre-line leading-relaxed text-[var(--ink)]">
                    {review.text}
                  </blockquote>
                )}
                <p className="mt-auto pt-4 text-sm text-[var(--ink-muted)]">
                  <span className="font-bold text-[var(--ink)]">
                    {review.authorName}
                  </span>
                  {" · "}
                  {getCategory(review.category)
                    ? tCatalog(`categories.${review.category}.label`)
                    : review.category}
                  {" · "}
                  {month.format(review.createdAt)}
                </p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
