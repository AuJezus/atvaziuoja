import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { categories } from "@/config/catalog";
import { categorySlug } from "@/config/category-slugs";
import { newcomersCopy } from "@/config/newcomers-page";
import { partnersCopy } from "@/config/partners-page";
import { Logo } from "@/components/brand/logo";
import { CookieSettingsButton } from "@/components/analytics/cookie-settings-button";

export function SiteFooter() {
  const t = useTranslations("footer");
  const tNames = useTranslations("serviceNames");
  const locale = useLocale() as Locale;
  const services = categories.filter((category) => category.id !== "nezinau");

  return (
    <footer className="site-dark mt-auto bg-[var(--night)] px-4 py-12 text-white sm:px-6 lg:px-10">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
        <div className="col-span-2 space-y-3">
          <Logo onDark />
          <p className="max-w-sm text-sm text-[var(--night-muted)]">
            {t("tagline")}
          </p>
          <ul className="flex gap-4 text-sm text-[var(--night-muted)]">
            <li>
              <a
                href="https://www.facebook.com/atvaziuoja.lt"
                target="_blank"
                rel="noopener"
                className="inline-block py-2 hover:text-white"
              >
                Facebook
              </a>
            </li>
            <li>
              <a
                href="https://www.instagram.com/atvaziuoja.lt/"
                target="_blank"
                rel="noopener"
                className="inline-block py-2 hover:text-white"
              >
                Instagram
              </a>
            </li>
          </ul>
        </div>

        <nav aria-labelledby="footer-services">
          <h2
            id="footer-services"
            className="text-sm font-bold text-white"
          >
            <Link href="/paslaugos" className="hover:text-[var(--hivis)]">
              {t("servicesTitle")}
            </Link>
          </h2>
          <ul className="mt-2 text-sm text-[var(--night-muted)]">
            {services.map((service) => (
              <li key={service.id}>
                <Link
                  href={{
                    pathname: "/paslaugos/[category]",
                    params: { category: categorySlug(service.id, locale) },
                  }}
                  className="inline-block py-2 hover:text-white"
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
            className="text-sm font-bold text-white"
          >
            {t("companyTitle")}
          </h2>
          <ul className="mt-2 text-sm text-[var(--night-muted)]">
            <li>
              <Link href="/kaip-veikia" className="inline-block py-2 hover:text-white">
                {t("howItWorks")}
              </Link>
            </li>
            <li>
              <Link href="/kainos" className="inline-block py-2 hover:text-white">
                {t("prices")}
              </Link>
            </li>
            <li>
              <Link href="/uzsienieciams" className="inline-block py-2 hover:text-white">
                {newcomersCopy[locale].breadcrumb}
              </Link>
            </li>
            <li>
              <Link href="/meistrams" className="inline-block py-2 hover:text-white">
                {t("forPros")}
              </Link>
            </li>
            <li>
              <Link href="/partneriams" className="inline-block py-2 hover:text-white">
                {partnersCopy[locale].breadcrumb}
              </Link>
            </li>
            <li>
              <Link href="/kontaktai" className="inline-block py-2 hover:text-white">
                {t("contacts")}
              </Link>
            </li>
            <li>
              <Link href="/salygos" className="inline-block py-2 hover:text-white">
                {t("terms")}
              </Link>
            </li>
            <li>
              <Link href="/privatumas" className="inline-block py-2 hover:text-white">
                {t("privacy")}
              </Link>
            </li>
            <li>
              <CookieSettingsButton label={t("cookieSettings")} />
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
