"use client";

import { useId, useRef, useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  isWaitlistOnly,
  proAreas,
  proAvailability,
  proTradeIds,
  proWaitlistAreas,
  translatedAreaIds,
} from "@/config/pro-options";
import { createProAction } from "@/lib/actions";
import { track } from "@/lib/analytics";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";
import { proSignupSchema } from "@/lib/pro-schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type ChipOption = { id: string; label: string };

function ChipGroup({
  legend,
  hint,
  options,
  selected,
  onToggle,
  invalid,
}: {
  legend: string;
  hint: string;
  options: ChipOption[];
  selected: string[];
  onToggle: (id: string) => void;
  invalid: boolean;
}) {
  return (
    <fieldset aria-invalid={invalid || undefined}>
      <legend className="text-sm font-semibold text-[var(--ink)]">
        {legend}
      </legend>
      <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{hint}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {options.map((option) => {
          const checked = selected.includes(option.id);
          return (
            <label
              key={option.id}
              className={cn(
                "cursor-pointer select-none rounded-lg border px-3.5 py-2 text-sm transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-[var(--pine)]/25",
                checked
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "border-[var(--line)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--pine)]/50",
                invalid && !checked && "border-destructive/50",
              )}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                onChange={() => onToggle(option.id)}
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function ProSignupForm() {
  const t = useTranslations("pros.form");
  const tPros = useTranslations("pros");
  const tErrors = useTranslations("pros.errors");
  const tCatalog = useTranslations("catalog");
  const locale = useLocale();
  const uid = useId();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [trades, setTrades] = useState<string[]>([]);
  const [areas, setAreas] = useState<string[]>([]);
  const [availability, setAvailability] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const started = useRef(false);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  const tradeOptions = proTradeIds.map((id) => ({
    id,
    label: tCatalog(`categories.${id}.label`),
  }));
  const areaOptions = proAreas.map((area) => ({
    id: area.id,
    label: translatedAreaIds.includes(area.id)
      ? tPros(`areas.${area.id}`)
      : area.label,
  }));
  const waitlistOptions = proWaitlistAreas.map((area) => ({
    id: area.id,
    label: tPros(`waitlistAreas.${area.id}`),
  }));
  const availabilityOptions = proAvailability.map((slot) => ({
    id: slot.id,
    label: tPros(`availability.${slot.id}`),
  }));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorKey(null);

    const input = {
      name,
      phone,
      email,
      trades,
      areas,
      availability,
      note,
      offersConsent: consent as true,
      website,
    };
    const parsed = proSignupSchema.safeParse(input);
    if (!parsed.success) {
      const reason = parsed.error.issues[0]?.message ?? "checkForm";
      track("pro_signup_failed", {
        reason,
        fields: [
          ...new Set(parsed.error.issues.map((issue) => String(issue.path[0]))),
        ].join(","),
      });
      setErrorKey(reason);
      return;
    }

    startTransition(async () => {
      prepareRateLimitBypass();
      try {
        const result = await createProAction(input, locale);
        if ("error" in result) {
          track("pro_signup_failed", { reason: result.error ?? "saveFailed" });
          setErrorKey(result.error ?? "saveFailed");
          return;
        }
        track("pro_signup_submitted", {
          trades: trades.join(","),
          waitlist: isWaitlistOnly(areas),
        });
        setDone(true);
      } catch {
        setErrorKey("saveFailed");
      }
    });
  }

  if (done) {
    return (
      <div
        role="status"
        className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-8 text-center"
      >
        <CheckCircle2 className="mx-auto size-10 text-[var(--pine)]" />
        <h3 className="mt-4 font-heading text-2xl font-extrabold text-[var(--ink)]">
          {t("successTitle")}
        </h3>
        <p className="mx-auto mt-2 max-w-md text-[var(--ink-muted)]">
          {isWaitlistOnly(areas) ? t("successWaitlistText") : t("successText")}
        </p>
        <Button asChild variant="outline" className="mt-6 rounded-lg">
          <Link href="/">{t("successBack")}</Link>
        </Button>
      </div>
    );
  }

  const error = errorKey
    ? tErrors.has(errorKey)
      ? tErrors(errorKey)
      : tErrors("checkForm")
    : null;
  const inputClass = "h-12 rounded-xl bg-[var(--card)] text-base md:text-base";
  const labelClass = "text-sm font-semibold text-[var(--ink)]";

  return (
    <form
      onSubmit={onSubmit}
      onFocus={() => {
        if (started.current) return;
        started.current = true;
        track("pro_signup_started");
      }}
      noValidate
      className="grid gap-6 rounded-xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[0_28px_64px_-48px_rgba(36,21,54,0.7)] sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label htmlFor={`${uid}-name`} className={labelClass}>
            {t("name")}
          </label>
          <Input
            id={`${uid}-name`}
            name="name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("namePlaceholder")}
            aria-invalid={errorKey?.startsWith("name") || undefined}
            className={inputClass}
          />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={`${uid}-phone`} className={labelClass}>
            {t("phone")}
          </label>
          <Input
            id={`${uid}-phone`}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t("phonePlaceholder")}
            aria-invalid={errorKey?.startsWith("phone") || undefined}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={`${uid}-email`} className={labelClass}>
          {t("email")}{" "}
          <span className="font-normal text-[var(--ink-muted)]">
            ({t("optional")})
          </span>
        </label>
        <Input
          id={`${uid}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={errorKey === "emailInvalid" || undefined}
          className={inputClass}
        />
      </div>

      <ChipGroup
        legend={t("trades")}
        hint={t("multiHint")}
        options={tradeOptions}
        selected={trades}
        onToggle={(id) => setTrades((list) => toggle(list, id))}
        invalid={errorKey === "tradesRequired"}
      />
      <ChipGroup
        legend={t("areas")}
        hint={t("multiHint")}
        options={areaOptions}
        selected={areas}
        onToggle={(id) => setAreas((list) => toggle(list, id))}
        invalid={errorKey === "areasRequired"}
      />
      <ChipGroup
        legend={t("waitlistAreas")}
        hint={t("waitlistHint")}
        options={waitlistOptions}
        selected={areas}
        onToggle={(id) => setAreas((list) => toggle(list, id))}
        invalid={errorKey === "areasRequired"}
      />
      <ChipGroup
        legend={t("availability")}
        hint={t("multiHint")}
        options={availabilityOptions}
        selected={availability}
        onToggle={(id) => setAvailability((list) => toggle(list, id))}
        invalid={errorKey === "availabilityRequired"}
      />

      <div className="grid gap-1.5">
        <label htmlFor={`${uid}-note`} className={labelClass}>
          {t("note")}{" "}
          <span className="font-normal text-[var(--ink-muted)]">
            ({t("optional")})
          </span>
        </label>
        <Textarea
          id={`${uid}-note`}
          name="note"
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("notePlaceholder")}
          className="rounded-xl bg-[var(--card)] text-base md:text-base"
        />
      </div>

      {/* Honeypot: hidden from people and assistive tech, tempting to bots. */}
      <div
        aria-hidden="true"
        className="absolute -left-[9999px] size-px overflow-hidden"
      >
        <label>
          Website
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </label>
      </div>

      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-[var(--ink-muted)]">
        <input
          type="checkbox"
          name="offersConsent"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          aria-invalid={errorKey === "consentRequired" || undefined}
          className="mt-1 size-4 shrink-0 accent-[var(--pine)]"
        />
        <span>
          {t.rich("consent", {
            link: (chunks) => (
              <Link
                href="/privatumas"
                target="_blank"
                className="font-medium text-[var(--pine)] underline underline-offset-2"
              >
                {chunks}
              </Link>
            ),
          })}
        </span>
      </label>

      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="h-14 rounded-lg text-lg font-bold"
      >
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
