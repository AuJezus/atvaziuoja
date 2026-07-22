import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const t = useTranslations("notFound");

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-20 text-center">
      <h1 className="font-heading text-3xl font-semibold">{t("title")}</h1>
      <p className="mt-2 text-[var(--ink-muted)]">{t("text")}</p>
      <Button asChild className="mt-6 rounded-full">
        <Link href="/">{t("cta")}</Link>
      </Button>
    </div>
  );
}
