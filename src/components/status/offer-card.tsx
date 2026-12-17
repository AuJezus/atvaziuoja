"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { answerCustomerOfferAction } from "@/lib/actions";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";
import { Button } from "@/components/ui/button";

export type StatusOffer = {
  id: string;
  who: string;
  when: string;
  quote: string | null;
};

/** One fixer's offer on the customer's status page, with yes and no. */
export function OfferCard({
  publicCode,
  offer,
}: {
  publicCode: string;
  offer: StatusOffer;
}) {
  const t = useTranslations("status");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const answer = (value: "accepted" | "declined") => {
    setError(null);
    startTransition(async () => {
      prepareRateLimitBypass();
      const fd = new FormData();
      fd.set("publicCode", publicCode);
      fd.set("offerId", offer.id);
      fd.set("answer", value);
      const result = await answerCustomerOfferAction(fd);
      if (result && "error" in result) {
        const key = `offerErrors.${result.error}`;
        setError(t.has(key) ? t(key) : t("offerErrors.saveFailed"));
      }
    });
  };

  return (
    <div className="rounded-xl border border-[var(--pine)]/30 bg-[var(--pine-soft)] p-5 sm:p-6">
      <p className="font-heading text-xl font-extrabold text-[var(--ink)]">
        {offer.who}
      </p>
      <p className="mt-1 text-[var(--ink)]">
        {t("offerWhen")} <strong>{offer.when}</strong>
      </p>
      <p className="mt-1 text-[var(--ink)]">
        {t("offerPrice")} <strong>{offer.quote ?? t("offerNoPrice")}</strong>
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
          onClick={() => answer("accepted")}
        >
          {pending ? t("offerSaving") : t("offerAccept")}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="rounded-lg"
          disabled={pending}
          onClick={() => answer("declined")}
        >
          {t("offerDecline")}
        </Button>
      </div>
    </div>
  );
}
