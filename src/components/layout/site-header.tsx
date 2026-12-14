import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/layout/language-switcher";

export function SiteHeader() {
  const t = useTranslations("header");

  return (
    <header className="relative z-20 flex items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-10">
      <Link href="/" className="shrink-0" aria-label="Atvažiuoja.lt">
        <Logo priority />
      </Link>
      <nav className="flex items-center gap-2 sm:gap-3">
        <Link
          href="/paslaugos"
          className="hidden text-sm font-medium text-[var(--ink-muted)] transition hover:text-[var(--ink)] sm:inline"
        >
          {t("services")}
        </Link>
        <Link
          href="/kaip-veikia"
          className="hidden text-sm font-medium text-[var(--ink-muted)] transition hover:text-[var(--ink)] sm:inline"
        >
          {t("howItWorks")}
        </Link>
        <Link
          href="/meistrams"
          className="hidden text-sm font-medium text-[var(--ink-muted)] transition hover:text-[var(--ink)] md:inline"
        >
          {t("forPros")}
        </Link>
        <LanguageSwitcher />
        <Button asChild size="sm" className="rounded-full px-4">
          <Link href="/uzklausa">{t("cta")}</Link>
        </Button>
      </nav>
    </header>
  );
}
