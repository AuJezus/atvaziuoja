"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { answerVisitChangeAction } from "@/lib/actions";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";
import { Button } from "@/components/ui/button";

/**
 * The booked fixer asks to move the visit: the customer agrees or keeps the
 * agreed time, on their status page.
 */
export function VisitChangeCard({
  publicCode,
  change,
  who,
}: {
  publicCode: string;
  change: { id: string; when: string };
  who: string | null;
}) {
  const t = useTranslations("status");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const answer = (agreed: boolean) => {
    setError(null);
    startTransition(async () => {
      prepareRateLimitBypass();
      const fd = new FormData();
      fd.set("publicCode", publicCode);
      fd.set("changeId", change.id);
      fd.set("answer", agreed ? "agreed" : "refused");
      const result = await answerVisitChangeAction(fd);
      if (result && "error" in result) {
        const key = `offerErrors.${result.error}`;
        setError(t.has(key) ? t(key) : t("offerErrors.saveFailed"));
      }
    });
  };

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 sm:p-6">
      <p className="text-sm font-medium text-amber-900">
        {t("visitChangeKicker")}
      </p>
      <p className="mt-2 text-[var(--ink)]">
        {t("visitChangeText", { who: who ?? "" })}{" "}
        <strong>{change.when}</strong>
      </p>
      <p className="mt-1 text-sm text-[var(--ink-muted)]">
        {t("visitChangeHint")}
      </p>
      {error && (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          size="lg"
          className="rounded-lg"
          disabled={pending}
          onClick={() => answer(true)}
        >
          {pending ? t("offerSaving") : t("visitChangeAgree")}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="rounded-lg"
          disabled={pending}
          onClick={() => answer(false)}
        >
          {t("visitChangeRefuse")}
        </Button>
      </div>
    </div>
  );
}
