"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { categories, type CategoryId } from "@/config/catalog";
import { categoryIcons } from "@/config/category-icons";
import { createLeadAction } from "@/lib/actions";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";
import { saveWizardPrefill } from "@/lib/wizard-session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics";

const fieldShell =
  "rounded-2xl border border-[var(--line)] bg-white transition-shadow focus-within:border-[var(--pine)]/50 focus-within:ring-4 focus-within:ring-[var(--pine)]/12";

export function HeroRequestForm() {
  const t = useTranslations("home.hero");
  const tCatalog = useTranslations("catalog");
  const tErrors = useTranslations("wizard.errors");
  const router = useRouter();
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState<CategoryId | "">("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onCategoryChange(id: CategoryId) {
    setCategory(id);
    setError(null);
    if (!email.trim()) {
      emailRef.current?.focus();
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!category) {
      setError(tErrors("category"));
      return;
    }

    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError(tErrors("emailInvalid"));
      emailRef.current?.focus();
      return;
    }

    startTransition(async () => {
      prepareRateLimitBypass();
      const result = await createLeadAction({
        email: trimmed,
        category,
        source: "hero",
      });
      if (result && "error" in result) {
        const key = result.error ?? "emailInvalid";
        setError(tErrors.has(key) ? tErrors(key) : key);
        return;
      }

      track("hero_form_submitted", { category });
      saveWizardPrefill({ email: trimmed, category });
      router.push({
        pathname: "/uzklausa",
        query: { category, email: trimmed },
      });
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-[26px] border border-white/80 bg-white/85 p-5 shadow-[0_28px_64px_-40px_rgba(36,21,54,0.7)] ring-1 ring-[var(--line)]/60 backdrop-blur-md sm:p-6"
    >
      <div>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <label
              htmlFor="hero-category"
              className="text-sm font-semibold text-[var(--ink)]"
            >
              {t("formCategoryLabel")}
            </label>
            <Select
              value={category || undefined}
              onValueChange={(value) => onCategoryChange(value as CategoryId)}
            >
              <SelectTrigger
                id="hero-category"
                aria-invalid={error === tErrors("category") || undefined}
                className={cn(
                  fieldShell,
                  "w-full px-4 text-base data-[size=default]:h-13 md:text-base",
                  "[&_svg:last-child]:size-4.5 [&_svg:last-child]:opacity-50",
                  "data-[placeholder]:text-[var(--ink-muted)]",
                )}
              >
                <SelectValue placeholder={t("formCategoryPlaceholder")} />
              </SelectTrigger>
              <SelectContent
                position="popper"
                className="w-[var(--radix-select-trigger-width)] min-w-60"
              >
                {categories.map((item) => {
                  const Icon = categoryIcons[item.id];
                  return (
                    <SelectItem key={item.id} value={item.id} className="py-2.5">
                      <Icon className="size-4.5 text-[var(--pine)]" />
                      <span>{tCatalog(`categories.${item.id}.label`)}</span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <label
              htmlFor="hero-email"
              className="text-sm font-semibold text-[var(--ink)]"
            >
              {t("formEmailLabel")}
            </label>
            <div className={cn(fieldShell, "relative")}>
              <Mail className="pointer-events-none absolute left-4 top-1/2 size-4.5 -translate-y-1/2 text-[var(--ink-muted)]" />
              <Input
                ref={emailRef}
                id="hero-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={t("formEmailPlaceholder")}
                className="h-13 rounded-2xl border-0 bg-transparent pl-11 text-base shadow-none focus-visible:ring-0 md:text-base"
              />
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              {t("formEmailHint")}
            </p>
          </div>
        </div>

        {error ? (
          <p className="mt-3 text-sm font-medium text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={pending}
          className="mt-5 h-13 w-full rounded-full text-base font-semibold shadow-[0_18px_36px_-18px_rgba(92,61,138,0.9)] transition-transform duration-200 motion-safe:hover:-translate-y-0.5"
        >
          {pending ? t("formSubmitting") : t("formCta")}
          {!pending ? (
            <ArrowRight className="size-4.5 transition-transform duration-200 group-hover/button:translate-x-0.5" />
          ) : null}
        </Button>

        <p className="mt-3 text-center text-xs text-[var(--ink-muted)]">
          {t("formMicrocopy")}
        </p>
      </div>
    </form>
  );
}
