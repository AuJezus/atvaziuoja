"use client";

import type {
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
} from "react-hook-form";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { isForeignPhone } from "@/lib/phone";
import type { WizardFormValues } from "@/lib/request-schema";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  errors: FieldErrors<WizardFormValues>;
  register: UseFormRegister<WizardFormValues>;
  setValue: UseFormSetValue<WizardFormValues>;
  phone: string;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  marketingConsent: boolean;
  textFieldOptions: (
    name: "name" | "phone" | "email" | "note",
  ) => {
    onBlur: () => void;
    onChange: () => void;
  };
};

export function ContactsStep({
  errors,
  register,
  setValue,
  phone,
  acceptedTerms,
  acceptedPrivacy,
  marketingConsent,
  textFieldOptions,
}: Props) {
  const t = useTranslations("wizard.contact");

  return (
    <section>
      <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-[var(--ink-muted)]">{t("lead")}</p>

      <FieldGroup className="mt-6">
        <Field data-invalid={Boolean(errors.name) || undefined}>
          <FieldLabel htmlFor="name">{t("nameLabel")}</FieldLabel>
          <Input
            {...register("name", textFieldOptions("name"))}
            id="name"
            aria-invalid={Boolean(errors.name)}
            placeholder={t("namePlaceholder")}
            autoComplete="name"
          />
          <FieldError errors={[errors.name]} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.phone) || undefined}>
            <FieldLabel htmlFor="phone">{t("phoneLabel")}</FieldLabel>
            <Input
              {...register("phone", textFieldOptions("phone"))}
              id="phone"
              type="tel"
              aria-invalid={Boolean(errors.phone)}
              placeholder="+3706..."
              autoComplete="tel"
            />
            {isForeignPhone(phone ?? "") && !errors.phone ? (
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                {t("phoneAbroadHint")}
              </p>
            ) : null}
            <FieldError errors={[errors.phone]} />
          </Field>

          <Field data-invalid={Boolean(errors.email) || undefined}>
            <FieldLabel htmlFor="email">{t("emailLabel")}</FieldLabel>
            <Input
              {...register("email", textFieldOptions("email"))}
              id="email"
              type="email"
              aria-invalid={Boolean(errors.email)}
              placeholder={t("emailPlaceholder")}
              autoComplete="email"
            />
            <FieldError errors={[errors.email]} />
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor="note">{t("noteLabel")}</FieldLabel>
          <Textarea
            {...register("note", textFieldOptions("note"))}
            id="note"
            rows={3}
            placeholder={t("notePlaceholder")}
          />
        </Field>

        <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
          <label className="flex items-start gap-3 text-sm text-[var(--ink)]">
            <Checkbox
              checked={acceptedTerms}
              onCheckedChange={(checked) =>
                setValue("acceptedTerms", checked === true, {
                  shouldDirty: true,
                })
              }
              className="mt-0.5"
            />
            <span>
              {t.rich("termsAgree", {
                terms: (chunks) => (
                  <Link
                    href="/salygos"
                    className="font-medium text-[var(--pine)] underline-offset-2 hover:underline"
                    target="_blank"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </span>
          </label>
          <FieldError errors={[errors.acceptedTerms]} />

          <label className="flex items-start gap-3 text-sm text-[var(--ink)]">
            <Checkbox
              checked={acceptedPrivacy}
              onCheckedChange={(checked) =>
                setValue("acceptedPrivacy", checked === true, {
                  shouldDirty: true,
                })
              }
              className="mt-0.5"
            />
            <span>
              {t.rich("privacyAgree", {
                privacy: (chunks) => (
                  <Link
                    href="/privatumas"
                    className="font-medium text-[var(--pine)] underline-offset-2 hover:underline"
                    target="_blank"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </span>
          </label>
          <FieldError errors={[errors.acceptedPrivacy]} />

          <label className="flex items-start gap-3 text-sm text-[var(--ink)]">
            <Checkbox
              checked={marketingConsent}
              onCheckedChange={(checked) =>
                setValue("marketingConsent", checked === true, {
                  shouldDirty: true,
                })
              }
              className="mt-0.5"
            />
            <span>{t("marketingAgree")}</span>
          </label>
        </div>
      </FieldGroup>
    </section>
  );
}
