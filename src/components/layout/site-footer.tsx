import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { categories } from "@/config/catalog";
import { categorySlug } from "@/config/category-slugs";
import { newcomersCopy } from "@/config/newcomers-page";
import { Logo } from "@/components/brand/logo";

export function SiteFooter() {
  const t = useTranslations("footer");
  const tNames = useTranslations("serviceNames");
  const locale = useLocale() as Locale;
  const services = categories.filter((category) => category.id !== "nezinau");

  return (
    <footer className="mt-auto border-t border-[var(--line)] bg-[var(--surface)] px-4 py-10 sm:px-6 lg:px-10">
      <div className="mx-auto grid max-w-5xl gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3 lg:col-span-2">
          <Logo />
          <p className="max-w-sm text-sm text-[var(--ink-muted)]">
            {t("tagline")}
          </p>
        </div>

        <nav aria-labelledby="footer-services">
          <h2
            id="footer-services"
            className="text-sm font-semibold text-[var(--ink)]"
          >
            <Link href="/paslaugos" className="hover:text-[var(--pine)]">
              {t("servicesTitle")}
            </Link>
          </h2>
          <ul className="mt-2 text-sm text-[var(--ink-muted)]">
            {services.map((service) => (
              <li key={service.id}>
                <Link
                  href={{
                    pathname: "/paslaugos/[category]",
                    params: { category: categorySlug(service.id, locale) },
                  }}
                  className="inline-block py-2 hover:text-[var(--ink)]"
                >
                  {tNames(service.id)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-labelledby="footer-company">
          <h2
            id="footer-company"
            className="text-sm font-semibold text-[var(--ink)]"
          >
            {t("companyTitle")}
          </h2>
          <ul className="mt-2 text-sm text-[var(--ink-muted)]">
            <li>
              <Link href="/kaip-veikia" className="inline-block py-2 hover:text-[var(--ink)]">
                {t("howItWorks")}
              </Link>
            </li>
            <li>
              <Link href="/uzsienieciams" className="inline-block py-2 hover:text-[var(--ink)]">
                {newcomersCopy[locale].breadcrumb}
              </Link>
            </li>
            <li>
              <Link href="/meistrams" className="inline-block py-2 hover:text-[var(--ink)]">
                {t("forPros")}
              </Link>
            </li>
            <li>
              <Link href="/kontaktai" className="inline-block py-2 hover:text-[var(--ink)]">
                {t("contacts")}
              </Link>
            </li>
            <li>
              <Link href="/salygos" className="inline-block py-2 hover:text-[var(--ink)]">
                {t("terms")}
              </Link>
            </li>
            <li>
              <Link href="/privatumas" className="inline-block py-2 hover:text-[var(--ink)]">
                {t("privacy")}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
