import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** Sends tradespeople to the sign-up page; on phones this was footer-only. */
export function ProsBand() {
  const t = useTranslations("home.pros");

  return (
    <section className="bg-[var(--primary)] px-4 py-16 text-[var(--primary-foreground)] sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="font-heading text-3xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            {t("title")}
          </h2>
          <p className="mt-3 text-lg leading-relaxed text-[var(--night)]/80">
            {t("text")}
          </p>
        </div>
        <Link
          href="/meistrams"
          className="inline-flex min-h-14 shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-[var(--night)] px-7 text-lg font-bold text-white transition hover:opacity-90 lg:self-auto"
        >
          {t("cta")}
          <ArrowRight className="size-5" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
