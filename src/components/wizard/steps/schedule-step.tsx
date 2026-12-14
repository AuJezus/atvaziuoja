"use client";

import { useMemo, useState } from "react";
import { format, parseISO, startOfDay } from "date-fns";
import { lt } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import type {
  FieldErrors,
  UseFormClearErrors,
  UseFormRegister,
  UseFormSetValue,
} from "react-hook-form";
import { useTranslations } from "next-intl";
import type { AddressSuggestion } from "@/app/api/address/suggest/route";
import {
  timeWindows,
  urgencyOptions,
  workingHourSlots,
} from "@/config/catalog";
import type { WizardFormValues } from "@/lib/request-schema";
import { isServedAddress, waitlistCityOf } from "@/lib/service-area";
import { AddressAutocomplete } from "@/components/wizard/address-autocomplete";
import { CityWaitlist } from "@/components/wizard/city-waitlist";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Props = {
  urgency: WizardFormValues["urgency"];
  preferredTimeWindow: string;
  preferredDate?: string;
  timeFrom?: string;
  timeTo?: string;
  address: string;
  addressStructured?: WizardFormValues["addressStructured"];
  category?: WizardFormValues["category"];
  errors: FieldErrors<WizardFormValues>;
  register: UseFormRegister<WizardFormValues>;
  setValue: UseFormSetValue<WizardFormValues>;
  clearErrors: UseFormClearErrors<WizardFormValues>;
};

export function ScheduleStep({
  urgency,
  preferredTimeWindow,
  preferredDate,
  timeFrom,
  timeTo,
  address,
  addressStructured,
  category,
  errors,
  register,
  setValue,
  clearErrors,
}: Props) {
  const t = useTranslations("wizard");
  const tCatalog = useTranslations("catalog");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const slots = useMemo(() => workingHourSlots(30), []);
  const selectedDate = preferredDate ? parseISO(preferredDate) : undefined;
  const outOfArea =
    Boolean(addressStructured) && !isServedAddress(addressStructured);

  function applySuggestion(suggestion: AddressSuggestion) {
    setValue("address", suggestion.addressText, { shouldDirty: true });
    setValue(
      "addressStructured",
      {
        addressText: suggestion.addressText,
        street: suggestion.street,
        building: suggestion.building,
        flat: suggestion.flat,
        postCode: suggestion.postCode,
        city: suggestion.city,
        municipality: suggestion.municipality,
      },
      { shouldDirty: true },
    );
    setValue("lat", suggestion.lat ?? null);
    setValue("lon", suggestion.lon ?? null);
    setValue("addressVerified", true, { shouldDirty: true });
    clearErrors("address");
  }

  return (
    <section>
      <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
        {t("schedule.title")}
      </h1>
      <p className="mt-2 text-[var(--ink-muted)]">{t("schedule.lead")}</p>

      <FieldGroup className="mt-6">
        <Field data-invalid={Boolean(errors.address) || undefined}>
          <FieldLabel>{t("schedule.addressLabel")}</FieldLabel>
          <AddressAutocomplete
            value={address}
            invalid={Boolean(errors.address)}
            placeholder={t("schedule.addressPlaceholder")}
            onSelect={applySuggestion}
            onClearVerified={() => {
              setValue("addressVerified", false, { shouldDirty: true });
              setValue("addressStructured", null);
            }}
          />
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            {t("schedule.addressHint")}
          </p>
          <FieldError errors={[errors.address]} />
          {outOfArea ? (
            <CityWaitlist
              // A new city starts a fresh form, not the last one's "done".
              key={waitlistCityOf(addressStructured)}
              city={waitlistCityOf(addressStructured)}
              category={category}
            />
          ) : null}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="entranceCode">
              {t("schedule.entranceCodeLabel")}
            </FieldLabel>
            <Input
              {...register("entranceCode")}
              id="entranceCode"
              placeholder={t("schedule.entranceCodePlaceholder")}
            />
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="entryInstructions">
              {t("schedule.entryInstructionsLabel")}
            </FieldLabel>
            <Textarea
              {...register("entryInstructions")}
              id="entryInstructions"
              rows={2}
              placeholder={t("schedule.entryInstructionsPlaceholder")}
            />
          </Field>
        </div>

        <Field>
          <FieldLabel>{t("schedule.urgencyLabel")}</FieldLabel>
          <div className="grid gap-2 sm:grid-cols-3">
            {urgencyOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  setValue("urgency", option.id, { shouldDirty: true });
                  if (option.id !== "planuojama") {
                    clearErrors("preferredDate");
                  }
                }}
                className={cn(
                  "rounded-2xl border px-3 py-3 text-left transition",
                  urgency === option.id
                    ? "border-[var(--ink)] bg-[var(--pine-soft)] ring-1 ring-[var(--ink)]"
                    : "border-[var(--line)] bg-[var(--card)]",
                )}
              >
                <div className="font-medium">
                  {tCatalog(`urgency.${option.id}.label`)}
                </div>
                <div className="text-xs text-[var(--ink-muted)]">
                  {tCatalog(`urgency.${option.id}.hint`)}
                </div>
              </button>
            ))}
          </div>
        </Field>

        {urgency === "planuojama" && (
          <Field data-invalid={Boolean(errors.preferredDate) || undefined}>
            <FieldLabel>{t("schedule.dateLabel")}</FieldLabel>
            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    "w-full justify-start rounded-xl font-normal",
                    !selectedDate && "text-muted-foreground",
                    errors.preferredDate && "border-destructive/50",
                  )}
                >
                  <CalendarIcon className="mr-2 size-4" />
                  {selectedDate
                    ? format(selectedDate, "yyyy-MM-dd", { locale: lt })
                    : t("schedule.datePlaceholder")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  locale={lt}
                  selected={selectedDate}
                  disabled={{ before: startOfDay(new Date()) }}
                  onSelect={(date) => {
                    if (!date) return;
                    setValue("preferredDate", format(date, "yyyy-MM-dd"), {
                      shouldDirty: true,
                    });
                    clearErrors("preferredDate");
                    setCalendarOpen(false);
                  }}
                />
              </PopoverContent>
            </Popover>
            <FieldError errors={[errors.preferredDate]} />
          </Field>
        )}

        <Field>
          <FieldLabel>{t("schedule.timeWindowLabel")}</FieldLabel>
          <p className="mb-2 text-xs text-[var(--ink-muted)]">
            {t("schedule.workingHoursHint")}
          </p>
          <div className="flex flex-wrap gap-2">
            {timeWindows.map((tw) => (
              <button
                key={tw.id}
                type="button"
                onClick={() => {
                  setValue("preferredTimeWindow", tw.id, { shouldDirty: true });
                  if (tw.id !== "custom") {
                    setValue("timeFrom", tw.from, { shouldDirty: true });
                    setValue("timeTo", tw.to, { shouldDirty: true });
                    clearErrors(["timeFrom", "timeTo"]);
                  }
                }}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-sm transition",
                  preferredTimeWindow === tw.id
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : "border-[var(--line)] bg-[var(--card)]",
                )}
              >
                {tCatalog(`timeWindows.${tw.id}`)}
              </button>
            ))}
          </div>
        </Field>

        {preferredTimeWindow === "custom" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={Boolean(errors.timeFrom) || undefined}>
              <FieldLabel htmlFor="timeFrom">
                {t("schedule.timeFromLabel")}
              </FieldLabel>
              <select
                id="timeFrom"
                className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
                value={timeFrom ?? ""}
                onChange={(e) => {
                  setValue("timeFrom", e.target.value, { shouldDirty: true });
                  clearErrors("timeFrom");
                }}
              >
                <option value="">{t("schedule.timeSelect")}</option>
                {slots.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
              <FieldError errors={[errors.timeFrom]} />
            </Field>
            <Field data-invalid={Boolean(errors.timeTo) || undefined}>
              <FieldLabel htmlFor="timeTo">
                {t("schedule.timeToLabel")}
              </FieldLabel>
              <select
                id="timeTo"
                className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
                value={timeTo ?? ""}
                onChange={(e) => {
                  setValue("timeTo", e.target.value, { shouldDirty: true });
                  clearErrors("timeTo");
                }}
              >
                <option value="">{t("schedule.timeSelect")}</option>
                {slots.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
              <FieldError errors={[errors.timeTo]} />
            </Field>
          </div>
        ) : null}
      </FieldGroup>
    </section>
  );
}
