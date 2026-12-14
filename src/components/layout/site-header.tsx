import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/layout/language-switcher";

export function SiteHeader() {
  const t = useTranslations("header");

  return (
    <header className="relative z-20 flex items-center justify-between gap-2 bg-[var(--night)] px-4 py-4 sm:px-6 lg:px-10">
      <Link href="/" className="shrink-0" aria-label="Atvažiuoja.lt">
        <Logo priority onDark />
      </Link>
      <nav className="flex shrink-0 items-center gap-1 min-[400px]:gap-1.5 sm:gap-3">
        <Link
          href="/paslaugos"
          className="hidden text-sm font-medium text-[var(--night-muted)] transition hover:text-white sm:inline"
        >
          {t("services")}
        </Link>
        <Link
          href="/kaip-veikia"
          className="hidden text-sm font-medium text-[var(--night-muted)] transition hover:text-white sm:inline"
        >
          {t("howItWorks")}
        </Link>
        <Link
          href="/meistrams"
          className="hidden text-sm font-medium text-[var(--night-muted)] transition hover:text-white md:inline"
        >
          {t("forPros")}
        </Link>
        <LanguageSwitcher />
        <Button asChild className="h-10 rounded-lg bg-[var(--hivis)] px-2.5 text-[0.8rem] font-bold text-[var(--night)] hover:bg-[var(--hivis)] hover:brightness-95 min-[400px]:px-3 min-[400px]:text-sm sm:px-4">
          <Link href="/uzklausa">{t("cta")}</Link>
        </Button>
      </nav>
    </header>
  );
}
