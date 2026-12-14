"use client";

import { useId, useState, useTransition } from "react";
import { CheckCircle2, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { createLeadAction } from "@/lib/actions";
import { track } from "@/lib/analytics";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";
import type { WizardFormValues } from "@/lib/request-schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  /** City of the address the customer picked, e.g. "Kaunas". */
  city: string;
  category?: WizardFormValues["category"];
};

/**
 * Shown under the address once it turns out to be outside Vilnius: says so
 * plainly and offers one email when the city opens.
 */
export function CityWaitlist({ city, category }: Props) {
  const t = useTranslations("wizard.waitlist");
  const inputId = useId();
  const [email, setEmail] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function join() {
    startTransition(async () => {
      prepareRateLimitBypass();
      try {
        const result = await createLeadAction({
          email,
          category: category || undefined,
          source: "waitlist",
          city,
        });
        if ("error" in result) {
          setInvalid(true);
          return;
        }
        track("city_waitlist_joined", { city });
        setDone(true);
      } catch {
        setInvalid(true);
      }
    });
  }

  return (
    <div
      role="status"
      className="rounded-2xl border border-[var(--line)] bg-[var(--pine-soft)] p-4"
    >
      <p className="flex items-start gap-2 font-semibold text-[var(--ink)]">
        <MapPin className="mt-0.5 size-4 shrink-0 text-[var(--pine)]" />
        {city ? t("title", { city }) : t("titleNoCity")}
      </p>
      {done ? (
        <p className="mt-2 flex items-start gap-2 text-sm text-[var(--ink)]">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--pine)]" />
          {t("done")}
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">{t("text")}</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label htmlFor={inputId} className="sr-only">
              {t("emailLabel")}
            </label>
            <Input
              id={inputId}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              aria-invalid={invalid || undefined}
              placeholder={t("emailPlaceholder")}
              onChange={(e) => {
                setEmail(e.target.value);
                setInvalid(false);
              }}
              onKeyDown={(e) => {
                // Enter must not submit the whole request wizard.
                if (e.key === "Enter") {
                  e.preventDefault();
                  join();
                }
              }}
              className="bg-[var(--card)]"
            />
            <Button
              type="button"
              onClick={join}
              disabled={pending}
              className="shrink-0"
            >
              {pending ? t("sending") : t("submit")}
            </Button>
          </div>
          {invalid ? (
            <p role="alert" className="mt-1.5 text-sm text-destructive">
              {t("emailInvalid")}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-[var(--ink-muted)]">{t("note")}</p>
        </>
      )}
    </div>
  );
}
