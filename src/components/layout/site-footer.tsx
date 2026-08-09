import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";

export function SiteFooter() {
  const t = useTranslations("footer");

  return (
    <footer className="mt-auto border-t border-[var(--line)] bg-[var(--surface)] px-4 py-10 sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-sm text-sm text-[var(--ink-muted)]">
            {t("tagline")}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--ink-muted)]">
          <Link href="/kaip-veikia" className="hover:text-[var(--ink)]">
            {t("howItWorks")}
          </Link>
          <Link href="/kontaktai" className="hover:text-[var(--ink)]">
            {t("contacts")}
          </Link>
          <Link href="/salygos" className="hover:text-[var(--ink)]">
            {t("terms")}
          </Link>
          <Link href="/privatumas" className="hover:text-[var(--ink)]">
            {t("privacy")}
          </Link>
        </div>
      </div>
    </footer>
  );
}
