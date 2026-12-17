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
  /** The wished hours when the offered time is outside them. */
  outside?: string | null;
};

/** One fixer's offer on the customer's status page, with yes and no. */
const PARTS = ["rytas", "priespietis", "popiet", "pavakarys", "betkada"];

export function OfferCard({
  publicCode,
  offer,
  wishDate,
  today,
}: {
  publicCode: string;
  offer: StatusOffer;
  /** The day the customer asked for, the starting point for another one. */
  wishDate: string | null;
  today: string;
}) {
  const tCatalog = useTranslations("catalog");
  const [retime, setRetime] = useState(false);
  const [date, setDate] = useState(
    wishDate && wishDate >= today ? wishDate : today,
  );
  const [part, setPart] = useState("");
  const t = useTranslations("status");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const answer = (value: "accepted" | "declined" | "retime") => {
    setError(null);
    startTransition(async () => {
      prepareRateLimitBypass();
      const fd = new FormData();
      fd.set("publicCode", publicCode);
      fd.set("offerId", offer.id);
      fd.set("answer", value);
      if (value === "retime") {
        fd.set("date", date);
        fd.set("window", part);
      }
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
      {offer.outside && (
        <p className="mt-1 text-sm font-medium text-amber-800">
          {t("offerOutside", { hours: offer.outside })}
        </p>
      )}
      <p className="mt-1 text-[var(--ink)]">
        {t("offerPrice")} <strong>{offer.quote ?? t("offerNoPrice")}</strong>
      </p>
      {error && (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      {retime ? (
        <div className="mt-4 space-y-3">
          <p className="font-medium text-[var(--ink)]">{t("otherTimeTitle")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-[var(--ink-muted)]">
              {t("otherTimeDay")}
              <input
                type="date"
                value={date}
                min={today}
                onChange={(event) => setDate(event.target.value)}
                className="mt-1 block h-11 w-full rounded-lg border border-[var(--line)] bg-white px-3 text-base text-[var(--ink)]"
              />
            </label>
            <label className="block text-sm text-[var(--ink-muted)]">
              {t("otherTimePart")}
              <select
                value={part}
                onChange={(event) => setPart(event.target.value)}
                className="mt-1 block h-11 w-full rounded-lg border border-[var(--line)] bg-white px-3 text-base text-[var(--ink)]"
              >
                <option value="">—</option>
                {PARTS.map((id) => (
                  <option key={id} value={id}>
                    {tCatalog(`timeWindows.${id}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="lg"
              className="rounded-lg"
              disabled={pending || !part || !date}
              onClick={() => answer("retime")}
            >
              {pending ? t("offerSaving") : t("otherTimeSend")}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              className="rounded-lg"
              disabled={pending}
              onClick={() => setRetime(false)}
            >
              {t("otherTimeBack")}
            </Button>
          </div>
        </div>
      ) : (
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
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="rounded-lg"
            disabled={pending}
            onClick={() => setRetime(true)}
          >
            {t("offerOtherTime")}
          </Button>
        </div>
      )}
    </div>
  );
}
