"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useForm, useWatch } from "react-hook-form";
import {
  categories,
  getCategory,
  timeWindows,
  urgencyOptions,
  type CategoryId,
} from "@/config/catalog";
import { createRequestAction } from "@/lib/actions";
import {
  createRequestSchema,
  fieldSchemas,
  wizardStepSchemas,
  type WizardFormValues,
} from "@/lib/request-schema";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { softSpring } from "@/lib/motion";

const steps = ["Paslauga", "Problema", "Laikas", "Kontaktai"] as const;

type Props = {
  initialCategory?: string;
};

export function RequestWizard({ initialCategory }: Props) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [step, setStep] = useState(initialCategory ? 1 : 0);
  const [direction, setDirection] = useState(1);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    control,
    register,
    getValues,
    setError,
    clearErrors,
    setValue,
    formState: { errors },
  } = useForm<WizardFormValues>({
    defaultValues: {
      category: (initialCategory as CategoryId) || ("" as CategoryId),
      problems: initialCategory === "nezinau" ? ["nezinau"] : [],
      description: "",
      urgency: "siandien",
      address: "",
      preferredDate: "",
      preferredTimeWindow: "diena",
      name: "",
      phone: "",
      email: "",
      note: "",
    },
  });

  const category = useWatch({ control, name: "category" });
  const problems = useWatch({ control, name: "problems" });
  const urgency = useWatch({ control, name: "urgency" });
  const preferredTimeWindow = useWatch({
    control,
    name: "preferredTimeWindow",
  });

  const selectedCategory = useMemo(
    () => (category ? getCategory(category) : undefined),
    [category],
  );

  const needsDescription =
    category === "nezinau" || (problems?.includes("nezinau") ?? false);

  function validateStep(currentStep: number): boolean {
    const schema = wizardStepSchemas[currentStep];
    const result = schema.safeParse(getValues());

    clearErrors();
    setFormError(null);

    if (result.success) return true;

    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string") {
        setError(key as keyof WizardFormValues, {
          type: "manual",
          message: issue.message,
        });
      }
    }

    return false;
  }

  function goNext() {
    if (!validateStep(step)) return;
    setDirection(1);
    setStep((s) => s + 1);
  }

  function goBack() {
    if (step === 0) {
      router.push("/");
      return;
    }
    clearErrors();
    setFormError(null);
    setDirection(-1);
    setStep((s) => s - 1);
  }

  function toggleProblem(id: string) {
    const current = getValues("problems") ?? [];
    const next =
      id === "nezinau"
        ? ["nezinau"]
        : current.includes(id)
          ? current.filter((p) => p !== id && p !== "nezinau")
          : [...current.filter((p) => p !== "nezinau"), id];

    setValue("problems", next, { shouldDirty: true });
    if (errors.problems) clearErrors("problems");
  }

  function onSubmit() {
    const fullResult = createRequestSchema.safeParse(getValues());

    clearErrors();
    setFormError(null);

    if (!fullResult.success) {
      for (const issue of fullResult.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string") {
          setError(key as keyof WizardFormValues, {
            type: "manual",
            message: issue.message,
          });
        }
      }
      return;
    }

    startTransition(async () => {
      try {
        const result = await createRequestAction({
          ...fullResult.data,
          description: fullResult.data.description?.trim() || undefined,
          preferredDate: fullResult.data.preferredDate || undefined,
          note: fullResult.data.note?.trim() || undefined,
        });
        if (result && "error" in result) {
          setFormError(result.error);
        }
      } catch (err) {
        if (err && typeof err === "object" && "digest" in err) return;
        setFormError("Nepavyko išsaugoti. Bandykite dar kartą.");
      }
    });
  }

  function validateField(name: keyof typeof fieldSchemas) {
    const value = getValues(name);

    if (name === "description") {
      const cat = getValues("category");
      const probs = getValues("problems") ?? [];
      const required = cat === "nezinau" || probs.includes("nezinau");
      if (required && (value ?? "").trim().length < 5) {
        setError("description", {
          type: "manual",
          message: "Aprašykite problemą bent keliais žodžiais.",
        });
        return;
      }
    }

    const result = fieldSchemas[name].safeParse(value);
    if (!result.success) {
      setError(name, {
        type: "manual",
        message: result.error.issues[0].message,
      });
    } else {
      clearErrors(name);
    }
  }

  /** register() options for a text field: validate on blur, re-validate live once an error is shown */
  function textFieldOptions(name: keyof typeof fieldSchemas) {
    return {
      onBlur: () => validateField(name),
      onChange: () => {
        if (errors[name]) validateField(name);
      },
    };
  }

  const err = (name: keyof WizardFormValues) => errors[name];
  const hasErr = (name: keyof WizardFormValues) => Boolean(errors[name]);

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-8 flex items-center gap-2">
        {steps.map((label, i) => (
          <div key={label} className="flex flex-1 flex-col gap-2">
            <div
              className={cn(
                "h-1.5 rounded-full transition-colors duration-300",
                i <= step ? "bg-[var(--pine)]" : "bg-[var(--line)]",
              )}
            />
            <span
              className={cn(
                "text-xs font-medium",
                i === step ? "text-[var(--ink)]" : "text-[var(--ink-muted)]",
              )}
            >
              {label}
            </span>
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)]/90 p-5 shadow-[0_20px_60px_-40px_rgba(36,21,54,0.45)] backdrop-blur sm:p-8">
        <div className="relative -mx-1 overflow-hidden px-1 py-1">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              initial={reduce ? false : { opacity: 0, x: direction * 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? undefined : { opacity: 0, x: direction * -24 }}
              transition={softSpring}
            >
              {step === 0 && (
                <section>
                  <h1 className="font-heading text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
                    Kokio meistro reikia?
                  </h1>
                  <p className="mt-2 text-[var(--ink-muted)]">
                    Pasirinkite specialistą — mes surasime, kas atvažiuos.
                  </p>

                  <Field
                    data-invalid={hasErr("category") || undefined}
                    className="mt-6"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      {categories.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setValue("category", item.id, {
                              shouldDirty: true,
                            });
                            setValue(
                              "problems",
                              item.id === "nezinau" ? ["nezinau"] : [],
                              { shouldDirty: true },
                            );
                            clearErrors(["category", "problems"]);
                          }}
                          className={cn(
                            "rounded-2xl border px-4 py-4 text-left transition",
                            category === item.id
                              ? "border-[var(--pine)] bg-[var(--pine-soft)] shadow-sm"
                              : "border-[var(--line)] bg-white/70 hover:border-[var(--pine)]/40",
                            hasErr("category") && "border-destructive/50",
                          )}
                        >
                          <div className="font-medium text-[var(--ink)]">
                            {item.label}
                          </div>
                          <div className="mt-1 text-sm text-[var(--ink-muted)]">
                            {item.description}
                          </div>
                        </button>
                      ))}
                    </div>
                    <FieldError errors={[err("category")]} />
                  </Field>
                </section>
              )}

              {step === 1 && selectedCategory && (
                <section>
                  <h1 className="font-heading text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
                    Kokia problema?
                  </h1>
                  <p className="mt-2 text-[var(--ink-muted)]">
                    {selectedCategory.label} — pasirinkite vieną ar daugiau.
                  </p>

                  <FieldGroup className="mt-6">
                    <Field data-invalid={hasErr("problems") || undefined}>
                      <div className="flex flex-wrap gap-2">
                        {selectedCategory.problems.map((problem) => {
                          const active = problems?.includes(problem.id);
                          return (
                            <button
                              key={problem.id}
                              type="button"
                              onClick={() => toggleProblem(problem.id)}
                              className={cn(
                                "rounded-full border px-4 py-2 text-sm font-medium transition",
                                active
                                  ? "border-[var(--pine)] bg-[var(--pine)] text-white"
                                  : "border-[var(--line)] bg-white/80 text-[var(--ink)] hover:border-[var(--pine)]/50",
                                hasErr("problems") &&
                                  !active &&
                                  "border-destructive/50",
                              )}
                            >
                              {problem.label}
                            </button>
                          );
                        })}
                      </div>
                      <FieldError errors={[err("problems")]} />
                    </Field>

                    <Field data-invalid={hasErr("description") || undefined}>
                      <FieldLabel htmlFor="description">
                        {needsDescription
                          ? "Aprašykite problemą *"
                          : "Papildoma informacija (nebūtina)"}
                      </FieldLabel>
                      <Textarea
                        {...register("description", textFieldOptions("description"))}
                        id="description"
                        aria-invalid={hasErr("description")}
                        placeholder="Pvz. teka po kriaukle virtuvėje, pastebėjome vakar..."
                        rows={4}
                      />
                      <FieldError errors={[err("description")]} />
                    </Field>
                  </FieldGroup>
                </section>
              )}

              {step === 2 && (
                <section>
                  <h1 className="font-heading text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
                    Kada ir kur?
                  </h1>
                  <p className="mt-2 text-[var(--ink-muted)]">
                    Kol kas aptarnaujame tik Vilnių.
                  </p>

                  <FieldGroup className="mt-6">
                    <Field data-invalid={hasErr("address") || undefined}>
                      <FieldLabel htmlFor="address">
                        Adresas Vilniuje *
                      </FieldLabel>
                      <Input
                        {...register("address", textFieldOptions("address"))}
                        id="address"
                        aria-invalid={hasErr("address")}
                        placeholder="Pvz. Gedimino pr. 1"
                      />
                      <FieldError errors={[err("address")]} />
                    </Field>

                    <Field>
                      <FieldLabel>Skubumas</FieldLabel>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {urgencyOptions.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => {
                              setValue("urgency", option.id, {
                                shouldDirty: true,
                              });
                              if (option.id !== "planuojama") {
                                clearErrors("preferredDate");
                              }
                            }}
                            className={cn(
                              "rounded-2xl border px-3 py-3 text-left transition",
                              urgency === option.id
                                ? "border-[var(--pine)] bg-[var(--pine-soft)]"
                                : "border-[var(--line)] bg-white/70",
                            )}
                          >
                            <div className="font-medium">{option.label}</div>
                            <div className="text-xs text-[var(--ink-muted)]">
                              {option.hint}
                            </div>
                          </button>
                        ))}
                      </div>
                    </Field>

                    {urgency === "planuojama" && (
                      <Field
                        data-invalid={hasErr("preferredDate") || undefined}
                      >
                        <FieldLabel htmlFor="date">
                          Pageidaujama data *
                        </FieldLabel>
                        <Input
                          {...register("preferredDate", {
                            onChange: (e) => {
                              if (e.target.value) clearErrors("preferredDate");
                            },
                          })}
                          id="date"
                          type="date"
                          aria-invalid={hasErr("preferredDate")}
                        />
                        <FieldError errors={[err("preferredDate")]} />
                      </Field>
                    )}

                    <Field>
                      <FieldLabel>Laiko langas</FieldLabel>
                      <div className="flex flex-wrap gap-2">
                        {timeWindows.map((tw) => (
                          <button
                            key={tw.id}
                            type="button"
                            onClick={() =>
                              setValue("preferredTimeWindow", tw.id, {
                                shouldDirty: true,
                              })
                            }
                            className={cn(
                              "rounded-full border px-3 py-1.5 text-sm transition",
                              preferredTimeWindow === tw.id
                                ? "border-[var(--pine)] bg-[var(--pine)] text-white"
                                : "border-[var(--line)] bg-white/80",
                            )}
                          >
                            {tw.label}
                          </button>
                        ))}
                      </div>
                    </Field>
                  </FieldGroup>
                </section>
              )}

              {step === 3 && (
                <section>
                  <h1 className="font-heading text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
                    Kontaktai
                  </h1>
                  <p className="mt-2 text-[var(--ink-muted)]">
                    Pranešime SMS ir el. paštu, kai rasime meistrą.
                  </p>

                  <FieldGroup className="mt-6">
                    <Field data-invalid={hasErr("name") || undefined}>
                      <FieldLabel htmlFor="name">Vardas *</FieldLabel>
                      <Input
                        {...register("name", textFieldOptions("name"))}
                        id="name"
                        aria-invalid={hasErr("name")}
                        placeholder="Jonas"
                        autoComplete="name"
                      />
                      <FieldError errors={[err("name")]} />
                    </Field>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field data-invalid={hasErr("phone") || undefined}>
                        <FieldLabel htmlFor="phone">Telefonas *</FieldLabel>
                        <Input
                          {...register("phone", textFieldOptions("phone"))}
                          id="phone"
                          type="tel"
                          aria-invalid={hasErr("phone")}
                          placeholder="+3706..."
                          autoComplete="tel"
                        />
                        <FieldError errors={[err("phone")]} />
                      </Field>

                      <Field data-invalid={hasErr("email") || undefined}>
                        <FieldLabel htmlFor="email">El. paštas *</FieldLabel>
                        <Input
                          {...register("email", textFieldOptions("email"))}
                          id="email"
                          type="email"
                          aria-invalid={hasErr("email")}
                          placeholder="jonas@email.lt"
                          autoComplete="email"
                        />
                        <FieldError errors={[err("email")]} />
                      </Field>
                    </div>

                    <Field>
                      <FieldLabel htmlFor="note">Pastaba (nebūtina)</FieldLabel>
                      <Textarea
                        {...register("note", textFieldOptions("note"))}
                        id="note"
                        rows={3}
                        placeholder="Pvz. šunys namuose, skambinti prieš atvykstant..."
                      />
                    </Field>
                  </FieldGroup>
                </section>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {formError ? (
          <FieldError className="mt-4">{formError}</FieldError>
        ) : null}

        <div className="mt-8 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            disabled={step === 0 || pending}
            onClick={goBack}
          >
            Atgal
          </Button>
          {step < 3 ? (
            <Button
              type="button"
              onClick={goNext}
              className="rounded-full px-6"
            >
              Toliau
            </Button>
          ) : (
            <Button
              type="button"
              disabled={pending}
              onClick={onSubmit}
              className="rounded-full px-6"
            >
              {pending ? "Siunčiama..." : "Pateikti užklausą"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
