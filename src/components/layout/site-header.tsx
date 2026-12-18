import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { LanguageSwitcher } from "@/components/layout/language-switcher";

export function SiteHeader() {
  const t = useTranslations("header");
  const tFooter = useTranslations("footer");

  return (
    <header className="site-dark relative z-20 flex items-center justify-between gap-2 bg-[var(--night)] px-4 py-4 max-[359px]:px-3 sm:px-6 lg:px-10">
      <Link href="/" className="shrink-0" aria-label="Atvažiuoja.lt">
        <Logo priority onDark />
      </Link>
      <nav className="flex shrink-0 items-center gap-2 sm:gap-3">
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
        <div className="hidden sm:block">
          <LanguageSwitcher />
        </div>
        <Button asChild className="h-10 rounded-lg bg-[var(--hivis)] px-3.5 text-sm font-bold max-[359px]:px-2 max-[359px]:text-xs text-[var(--night)] hover:bg-[var(--hivis)] hover:brightness-95 sm:px-4">
          <Link href="/uzklausa">{t("cta")}</Link>
        </Button>
        <MobileMenu
          label={t("menu")}
          cta={t("cta")}
          items={[
            { href: "/paslaugos", label: t("services") },
            { href: "/kaip-veikia", label: t("howItWorks") },
            { href: "/meistrams", label: t("forPros") },
            { href: "/kontaktai", label: tFooter("contacts") },
          ]}
        >
          <LanguageSwitcher />
        </MobileMenu>
      </nav>
    </header>
  );
}
