"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  AnimatePresence,
  LazyMotion,
  domAnimation,
  m,
  useReducedMotion,
} from "motion/react";
import { useForm, useWatch } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { needsProblemDescription, type CategoryId } from "@/config/catalog";
import { createRequestAction } from "@/lib/actions";
import { getAttribution } from "@/lib/attribution";
import {
  aggregateCatalogEstimates,
  formatDurationBand,
  formatPriceBand,
} from "@/lib/estimates";
import { useBandLabels } from "@/lib/use-band-labels";
import {
  createRequestSchema,
  fieldSchemas,
  wizardStepSchemas,
  type WizardFormValues,
} from "@/lib/request-schema";
import { createWizardDefaults } from "@/lib/wizard-defaults";
import type { WizardDraftSnapshot } from "@/lib/wizard-draft";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";
import { readWizardPrefill } from "@/lib/wizard-session";
import { softSpring } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { track } from "@/lib/analytics";
import { ProblemsStep } from "@/components/wizard/steps/problems-step";
import { InterviewStep } from "@/components/wizard/steps/interview-step";
import { ScheduleStep } from "@/components/wizard/steps/schedule-step";
import {
  applyAddressSuggestion,
  fetchAddressSuggestions,
} from "@/components/wizard/address-autocomplete";
import { looksLikeAddress, matchTypedAddress } from "@/lib/address-match";
import type { CatalogMatch } from "@/lib/wizard-classify";
import { ConfirmStep } from "@/components/wizard/steps/confirm-step";
import { ContactsStep } from "@/components/wizard/steps/contacts-step";

type Props = {
  initialCategory?: string;
  initialEmail?: string;
  initialProblems?: string[];
  initialDraft?: WizardDraftSnapshot | null;
};

/** Analytics names for the wizard steps, in order. */
const WIZARD_STEP_NAMES = [
  "problems",
  "interview",
  "schedule",
  "confirm",
  "contacts",
] as const;

export function RequestWizard({
  initialCategory,
  initialEmail,
  initialProblems,
  initialDraft = null,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const locale = useLocale() as Locale;
  const t = useTranslations("wizard");
  const tErrors = useTranslations("wizard.errors");
  const tConfirm = useTranslations("wizard.confirm");
  const bands = useBandLabels();
  const [step, setStep] = useState(initialDraft?.step ?? 0);
  const [direction, setDirection] = useState(1);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [hydrated, setHydrated] = useState(Boolean(initialDraft));
  const [answeredCount, setAnsweredCount] = useState(() =>
    (initialDraft?.values.aiTranscript ?? []).filter(
      (message) => message.role === "user",
    ).length,
  );
  const [aiUnavailable, setAiUnavailable] = useState(false);
  const [interviewEditing, setInterviewEditing] = useState(
    Boolean(initialDraft?.interviewEditing),
  );
  const [draftId, setDraftId] = useState<string | null>(initialDraft?.id ?? null);
  const savingRef = useRef(false);
  const draftIdRef = useRef(draftId);
  useEffect(() => {
    draftIdRef.current = draftId;
  }, [draftId]);

  const steps = [
    t("steps.problem"),
    t("steps.describe"),
    t("steps.time"),
    t("steps.confirm"),
    t("steps.contacts"),
  ];

  const {
    control,
    register,
    getValues,
    setError,
    clearErrors,
    setValue,
    formState: { errors },
  } = useForm<WizardFormValues>({
    defaultValues: createWizardDefaults({
      category: initialCategory,
      email: initialEmail,
      problems: initialProblems,
      draft: initialDraft,
    }),
  });

  useEffect(() => {
    if (hydrated) return;
    const prefill = readWizardPrefill();
    const email = initialEmail || prefill?.email;
    const category =
      (initialCategory as CategoryId | undefined) || prefill?.category;
    if (email) setValue("email", email);
    if (category) {
      setValue("category", category);
      if (initialProblems?.length) {
        setValue("problems", initialProblems);
      } else if (category === "nezinau") {
        setValue("problems", ["nezinau"]);
      }
    }
    const frame = requestAnimationFrame(() => setHydrated(true));
    return () => cancelAnimationFrame(frame);
  }, [hydrated, initialCategory, initialEmail, initialProblems, setValue]);

  // Keep draft id in the URL so a refresh restores the same session.
  useEffect(() => {
    if (!draftId || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("draft") === draftId) return;
    url.searchParams.set("draft", draftId);
    url.searchParams.delete("email");
    url.searchParams.delete("category");
    window.history.replaceState(window.history.state, "", url.toString());
  }, [draftId, pathname]);

  const category = useWatch({ control, name: "category" });
  const problems = useWatch({ control, name: "problems" });
  const urgency = useWatch({ control, name: "urgency" });
  const preferredTimeWindow = useWatch({
    control,
    name: "preferredTimeWindow",
  });
  const preferredDate = useWatch({ control, name: "preferredDate" });
  const timeFrom = useWatch({ control, name: "timeFrom" });
  const timeTo = useWatch({ control, name: "timeTo" });
  const address = useWatch({ control, name: "address" });
  const addressStructured = useWatch({ control, name: "addressStructured" });
  const phone = useWatch({ control, name: "phone" });
  const acceptedTerms = useWatch({ control, name: "acceptedTerms" });
  const acceptedPrivacy = useWatch({ control, name: "acceptedPrivacy" });
  const marketingConsent = useWatch({ control, name: "marketingConsent" });
  const aiDone = useWatch({ control, name: "aiDone" });
  const allValues = useWatch({ control }) as WizardFormValues;

  // Debounced autosave: chats, photos (data URLs), and every selection land in DB.
  useEffect(() => {
    if (!hydrated) return;
    const hasProgress =
      Boolean(allValues.email?.trim()) ||
      Boolean(allValues.category) ||
      (allValues.problems?.length ?? 0) > 0 ||
      (allValues.aiTranscript?.length ?? 0) > 0 ||
      (allValues.imageUrls?.length ?? 0) > 0 ||
      step > 0;
    if (!hasProgress) return;

    const timer = window.setTimeout(async () => {
      if (savingRef.current) return;
      savingRef.current = true;
      try {
        const res = await fetch("/api/wizard/draft", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...prepareRateLimitBypass(),
          },
          body: JSON.stringify({
            id: draftIdRef.current ?? undefined,
            step,
            interviewEditing,
            values: getValues(),
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { id?: string };
        if (data.id && data.id !== draftIdRef.current) {
          setDraftId(data.id);
        }
      } catch {
        // Offline / transient — next change will retry.
      } finally {
        savingRef.current = false;
      }
    }, 700);

    return () => window.clearTimeout(timer);
  }, [allValues, step, interviewEditing, hydrated, getValues]);

  const needsDescription = needsProblemDescription(
    category || "",
    problems ?? [],
  );

  // Soft gate: the interview normally ends itself, but the customer can bail
  // out after a few answers, and a dead AI must never block the wizard.
  const canSkipInterview = answeredCount >= 3 || aiUnavailable;
  // Funnel analytics: one "viewed" event per step the visitor actually sees.
  const stepStartedRef = useRef(0);
  const stepRef = useRef(step);
  const submittedRef = useRef(false);
  const secondsOnStep = () =>
    Math.round((Date.now() - stepStartedRef.current) / 1000);
  useEffect(() => {
    if (!hydrated) return;
    stepRef.current = step;
    stepStartedRef.current = Date.now();
    track("wizard_step_viewed", {
      step,
      step_name: WIZARD_STEP_NAMES[step],
      category: getValues("category") || null,
      resumed: Boolean(initialDraft),
      went_back: direction === -1,
    });
    // `direction` and `initialDraft` only describe how the step was reached.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, hydrated, getValues]);

  // Where people give up: fires when the tab closes or they leave the form
  // without sending it.
  useEffect(() => {
    if (!hydrated) return;
    const abandoned = () => {
      if (submittedRef.current) return;
      track(
        "wizard_abandoned",
        {
          step: stepRef.current,
          step_name: WIZARD_STEP_NAMES[stepRef.current],
          category: getValues("category") || null,
          seconds_on_step: secondsOnStep(),
        },
        { beacon: true },
      );
    };
    window.addEventListener("pagehide", abandoned);
    return () => window.removeEventListener("pagehide", abandoned);
  }, [hydrated, getValues]);

  // The AI interview is the longest step, so it gets its own detail.
  const interviewSeen = useRef({ answers: answeredCount, done: Boolean(aiDone) });
  useEffect(() => {
    if (!hydrated || step !== 1) return;
    const seen = interviewSeen.current;
    if (answeredCount > seen.answers) {
      track("wizard_interview_answered", { answers: answeredCount, category });
    }
    if (aiDone && !seen.done) {
      track("wizard_interview_finished", { answers: answeredCount, category });
    }
    interviewSeen.current = { answers: answeredCount, done: Boolean(aiDone) };
  }, [answeredCount, aiDone, hydrated, step, category]);
  useEffect(() => {
    if (aiUnavailable) track("wizard_ai_unavailable", { category });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiUnavailable]);
  const photoCount = allValues.imageUrls?.length ?? 0;
  const photosSeen = useRef(photoCount);
  useEffect(() => {
    if (hydrated && photoCount > photosSeen.current) {
      track("wizard_photo_added", { photos: photoCount, category });
    }
    photosSeen.current = photoCount;
  }, [photoCount, hydrated, category]);

  /** Which fields stopped the visitor, never what they typed. */
  function trackInvalid(fields: unknown[], atSubmit = false) {
    track("wizard_validation_failed", {
      step,
      step_name: WIZARD_STEP_NAMES[step],
      category,
      at_submit: atSubmit,
      fields: [...new Set(fields.filter((f) => typeof f === "string"))].join(","),
    });
  }

  const interviewBlocked = step === 1 && !aiDone && !canSkipInterview;
  const showSkipLabel = step === 1 && !aiDone && !aiUnavailable && canSkipInterview;

  const estimate = useMemo(
    () =>
      category
        ? aggregateCatalogEstimates(category, problems ?? [])
        : { hasUnknown: false },
    [category, problems],
  );

  // The estimate stays in view after the job is picked, so nobody reaches the
  // contact form wondering what the visit will cost.
  const pinnedPrice = formatPriceBand(
    allValues.aiPriceFrom ?? estimate.priceFrom ?? undefined,
    allValues.aiPriceTo ?? estimate.priceTo ?? undefined,
    bands,
  );
  const pinnedDuration = formatDurationBand(
    allValues.aiDurationFrom ?? estimate.durationFrom ?? undefined,
    allValues.aiDurationTo ?? estimate.durationTo ?? undefined,
    allValues.aiDurationUnit ?? estimate.durationUnit ?? undefined,
    bands,
  );
  const showPinnedEstimate =
    hydrated && Boolean(pinnedPrice) && (step === 1 || step === 2 || step === 4);

  function translateIssueMessage(key: string) {
    return tErrors.has(key) ? tErrors(key) : key;
  }

  function validateStep(currentStep: number): boolean {
    const schema = wizardStepSchemas[currentStep];
    const result = schema.safeParse(getValues());

    clearErrors();
    setFormError(null);

    if (result.success) return true;

    trackInvalid(result.error.issues.map((issue) => issue.path[0]));
    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string") {
        setError(key as keyof WizardFormValues, {
          type: "manual",
          message: translateIssueMessage(issue.message),
        });
      }
    }

    // On a phone the refused field is usually above the fold by the time
    // "Toliau" is pressed: bring it (and its message) back into view.
    requestAnimationFrame(() => {
      document
        .querySelector('main [data-invalid="true"], main [aria-invalid="true"]')
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
    });

    return false;
  }

  /**
   * An address typed but not tapped in the list: take the suggestion it
   * clearly means; when the lookup has nothing (or the same text comes back a
   * second time) accept it as typed, so nobody is stuck on this step.
   */
  const addressRefused = useRef<string | null>(null);
  const [settling, setSettling] = useState(false);
  async function settleTypedAddress() {
    if (getValues("addressVerified") || getValues("addressUnlisted")) return;
    const typed = (getValues("address") ?? "").trim();
    if (typed.length < 3) return;
    let suggestions: Awaited<ReturnType<typeof fetchAddressSuggestions>> = [];
    try {
      suggestions = await fetchAddressSuggestions(typed);
    } catch {
      suggestions = [];
    }
    // Typing went on while we were asking: leave it for the next press.
    if ((getValues("address") ?? "").trim() !== typed) return;
    const match = matchTypedAddress(typed, suggestions);
    let how: "matched" | "unlisted" | null = null;
    if (match) {
      applyAddressSuggestion(setValue, match);
      how = "matched";
    } else if (
      looksLikeAddress(typed) &&
      (suggestions.length === 0 || addressRefused.current === typed)
    ) {
      setValue("addressUnlisted", true, { shouldDirty: true });
      how = "unlisted";
    }
    addressRefused.current = how ? null : typed;
    if (how) track("wizard_address_settled", { how, category });
  }

  /**
   * "Describe it in your own words": the model files the description under a
   * catalog job and the interview opens with those words already said. When
   * it cannot (no model, no match), the request still goes on as "not sure"
   * with the description attached, so typing here never ends in an error.
   */
  const [describeText, setDescribeText] = useState("");
  const [describing, setDescribing] = useState(false);
  const [describeError, setDescribeError] = useState(false);
  async function describeJob() {
    const text = describeText.trim();
    if (describing) return;
    if (text.length < 5) {
      setDescribeError(true);
      return;
    }
    setDescribeError(false);
    setDescribing(true);
    let match: CatalogMatch = {
      category: "nezinau",
      problems: ["nezinau"],
      matched: false,
    };
    let how = "no_ai";
    try {
      const res = await fetch("/api/wizard/classify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...prepareRateLimitBypass(),
        },
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        const data = (await res.json()) as { match?: CatalogMatch };
        if (data.match) {
          match = data.match;
          how = match.matched ? "matched" : "unsure";
        }
      }
    } catch {
      // Offline or the model is down: carry on with the customer's words.
    }
    setDescribing(false);

    setValue("category", match.category, { shouldDirty: true });
    setValue("problems", match.problems, { shouldDirty: true });
    setValue("description", text, { shouldDirty: true });
    // A fresh interview that starts from what was just typed.
    setValue("aiTranscript", [{ role: "user", content: text }], {
      shouldDirty: true,
    });
    setValue("aiFacts", []);
    setValue("aiDone", false);
    setValue("aiJobKey", "");
    setValue("aiAssistTurnBase", 0);
    setValue("aiSummary", "");
    setValue("aiSummaryLt", "");
    setValue("aiPriceFrom", null);
    setValue("aiPriceTo", null);
    setValue("aiDurationFrom", null);
    setValue("aiDurationTo", null);
    setValue("aiDurationUnit", null);
    setInterviewEditing(false);
    const band = aggregateCatalogEstimates(match.category, match.problems);
    setValue("estimatedPriceFrom", band.priceFrom ?? null);
    setValue("estimatedPriceTo", band.priceTo ?? null);
    setValue("estimatedDurationFrom", band.durationFrom ?? null);
    setValue("estimatedDurationTo", band.durationTo ?? null);
    setValue("estimatedDurationUnit", band.durationUnit ?? null);
    clearErrors();
    setFormError(null);
    setDescribeText("");

    // What was picked, never what was typed.
    track("wizard_described", {
      how,
      category: match.category,
      problems: match.problems.join(","),
    });
    track("wizard_step_completed", {
      step: 0,
      step_name: WIZARD_STEP_NAMES[0],
      category: match.category,
      seconds_on_step: secondsOnStep(),
      problems: match.problems.join(","),
      described: true,
    });
    setDirection(1);
    setStep(1);
  }

  async function goNext() {
    if (settling) return;
    // Typed a description and pressed "Toliau" instead of the box's own
    // button: that is the same request, not a missing category.
    if (
      step === 0 &&
      describeText.trim().length >= 5 &&
      (getValues("problems") ?? []).length === 0
    ) {
      await describeJob();
      return;
    }
    if (step === 2) {
      setSettling(true);
      try {
        await settleTypedAddress();
      } finally {
        setSettling(false);
      }
    }
    // "Papildyti" reopens the chat; Toliau from there returns to the estimate
    // card instead of advancing the wizard.
    if (step === 1 && interviewEditing) {
      setInterviewEditing(false);
      return;
    }
    if (interviewBlocked) return;
    // Leaving the interview early still has to satisfy describeStepSchema, so
    // fall back to the AI brief, then to whatever the customer typed in chat.
    if (step === 1 && !getValues("description")?.trim()) {
      const summary = getValues("aiSummary")?.trim();
      const typed = (getValues("aiTranscript") ?? [])
        .filter((message) => message.role === "user")
        .map((message) => message.content)
        .join(" ");
      const fallback = summary || typed;
      if (fallback) setValue("description", fallback);
    }
    if (!validateStep(step)) return;
    if (step === 0 && category) {
      const band = aggregateCatalogEstimates(category, getValues("problems"));
      setValue("estimatedPriceFrom", band.priceFrom ?? null);
      setValue("estimatedPriceTo", band.priceTo ?? null);
      setValue("estimatedDurationFrom", band.durationFrom ?? null);
      setValue("estimatedDurationTo", band.durationTo ?? null);
      setValue("estimatedDurationUnit", band.durationUnit ?? null);
    }
    setDirection(1);
    track("wizard_step_completed", {
      step,
      step_name: WIZARD_STEP_NAMES[step],
      category,
      seconds_on_step: secondsOnStep(),
      ...(step === 0
        ? { problems: (getValues("problems") ?? []).join(",") }
        : {}),
      ...(step === 1
        ? {
            interview_skipped: showSkipLabel,
            interview_answers: answeredCount,
            ai_unavailable: aiUnavailable,
            photos: photoCount,
          }
        : {}),
      ...(step === 2
        ? {
            urgency: getValues("urgency") || null,
            time_window: getValues("preferredTimeWindow") || null,
            picked_date: Boolean(getValues("preferredDate")),
          }
        : {}),
    });
    setStep((s) => s + 1);
  }

  function goBack() {
    track("wizard_back_clicked", {
      step,
      step_name: WIZARD_STEP_NAMES[step],
      category,
    });
    if (step === 0) {
      router.push("/");
      return;
    }
    clearErrors();
    setFormError(null);
    setDirection(-1);
    setStep((s) => s - 1);
  }

  function onSubmit() {
    const fullResult = createRequestSchema.safeParse(getValues());

    clearErrors();
    setFormError(null);

    track("wizard_submit_clicked", {
      category,
      seconds_on_step: secondsOnStep(),
    });
    if (!fullResult.success) {
      trackInvalid(
        fullResult.error.issues.map((issue) => issue.path[0]),
        true,
      );
      for (const issue of fullResult.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string") {
          setError(key as keyof WizardFormValues, {
            type: "manual",
            message: translateIssueMessage(issue.message),
          });
        }
      }
      setFormError(tErrors("checkForm"));
      return;
    }

    startTransition(async () => {
      try {
        // Syncs the localStorage bypass secret into a cookie for Server Actions.
        prepareRateLimitBypass();
        // A successful submit redirects away and never comes back here.
        submittedRef.current = true;
        const result = await createRequestAction(
          {
            ...fullResult.data,
            description: fullResult.data.description?.trim() || undefined,
            preferredDate: fullResult.data.preferredDate || undefined,
            note: fullResult.data.note?.trim() || undefined,
          },
          locale,
          draftIdRef.current ?? undefined,
          getAttribution() ?? undefined,
        );
        if (result && "error" in result) {
          submittedRef.current = false;
          track("wizard_submit_failed", { category, reason: result.error });
          setFormError(translateIssueMessage(result.error));
        }
      } catch (err) {
        if (err && typeof err === "object" && "digest" in err) return;
        submittedRef.current = false;
        track("wizard_submit_failed", { category, reason: "exception" });
        setFormError(tErrors("saveFailed"));
      }
    });
  }

  function validateField(name: keyof typeof fieldSchemas) {
    const value = getValues(name);

    if (name === "description") {
      const cat = getValues("category");
      const probs = getValues("problems") ?? [];
      const required = needsProblemDescription(cat, probs);
      if (required && (value ?? "").trim().length < 5) {
        setError("description", {
          type: "manual",
          message: tErrors("descriptionRequired"),
        });
        return;
      }
    }

    const result = fieldSchemas[name].safeParse(value);
    if (!result.success) {
      setError(name, {
        type: "manual",
        message: translateIssueMessage(result.error.issues[0].message),
      });
    } else {
      clearErrors(name);
    }
  }

  function textFieldOptions(name: keyof typeof fieldSchemas) {
    return {
      onBlur: () => validateField(name),
      onChange: () => {
        if (errors[name]) validateField(name);
      },
    };
  }

  return (
    <LazyMotion features={domAnimation} strict>
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-8 flex items-center gap-2">
          {steps.map((label, i) => (
            <div key={label} className="flex flex-1 flex-col gap-2">
              <div
                className={cn(
                  "h-1.5 rounded-full transition-colors duration-300",
                  i <= step ? "bg-[var(--primary)]" : "bg-[var(--line)]",
                )}
              />
              <span
                className={cn(
                  "hidden text-xs font-medium sm:block",
                  i === step ? "text-[var(--ink)]" : "text-[var(--ink-muted)]",
                )}
              >
                {label}
              </span>
            </div>
          ))}
        </div>

        {showPinnedEstimate ? (
          <div className="sticky top-2 z-20 mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 site-dark rounded-lg bg-[var(--night)] px-4 py-2.5 text-white shadow-[0_14px_30px_-12px_rgba(0,0,0,0.8)]">
            <span className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--night-muted)]">
              {tConfirm("estimateLabel")}
            </span>
            <span className="text-sm">
              <span className="font-heading text-lg font-extrabold text-[var(--hivis)]">
                {pinnedPrice}
              </span>
              {pinnedDuration ? (
                <span className="ml-2 text-[var(--night-muted)]">
                  {pinnedDuration}
                </span>
              ) : null}
            </span>
          </div>
        ) : null}

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[0_20px_60px_-40px_rgba(36,21,54,0.45)] sm:p-8">
          <div className="relative -mx-1 overflow-hidden px-1 py-1">
            <AnimatePresence mode="wait" custom={direction}>
              <m.div
                key={step}
                custom={direction}
                initial={reduce ? false : { opacity: 0, x: direction * 28 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? undefined : { opacity: 0, x: direction * -24 }}
                transition={softSpring}
              >
                {step === 0 && (
                  <ProblemsStep
                    category={category}
                    problems={problems ?? []}
                    errors={errors}
                    setValue={setValue}
                    getValues={getValues}
                    clearErrors={clearErrors}
                    describeText={describeText}
                    describing={describing}
                    describeError={describeError}
                    onDescribeText={(text) => {
                      setDescribeText(text);
                      if (describeError) setDescribeError(false);
                    }}
                    onDescribe={describeJob}
                  />
                )}
                {step === 1 && (
                  <InterviewStep
                    values={allValues}
                    errors={errors}
                    register={register}
                    setValue={setValue}
                    textFieldOptions={textFieldOptions}
                    needsDescription={needsDescription}
                    editing={interviewEditing}
                    onEditingChange={setInterviewEditing}
                    onAnsweredCountChange={setAnsweredCount}
                    onUnavailableChange={setAiUnavailable}
                    onChangeJob={goBack}
                  />
                )}
                {step === 2 && (
                  <ScheduleStep
                    urgency={urgency}
                    preferredTimeWindow={preferredTimeWindow}
                    preferredDate={preferredDate}
                    timeFrom={timeFrom}
                    timeTo={timeTo}
                    address={address}
                    addressStructured={addressStructured}
                    category={category}
                    errors={errors}
                    register={register}
                    setValue={setValue}
                    clearErrors={clearErrors}
                  />
                )}
                {step === 3 && (
                  <ConfirmStep values={allValues} estimate={estimate} />
                )}
                {step === 4 && (
                  <ContactsStep
                    errors={errors}
                    register={register}
                    setValue={setValue}
                    phone={phone ?? ""}
                    acceptedTerms={Boolean(acceptedTerms)}
                    acceptedPrivacy={Boolean(acceptedPrivacy)}
                    marketingConsent={Boolean(marketingConsent)}
                    textFieldOptions={textFieldOptions}
                  />
                )}
              </m.div>
            </AnimatePresence>
          </div>

          {formError ? (
            <FieldError className="mt-4">{formError}</FieldError>
          ) : null}

          <div className="mt-8 flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={goBack}
              className="h-11 rounded-lg px-4"
            >
              {t("back")}
            </Button>
            {step < 4 ? (
              <Button
                type="button"
                onClick={goNext}
                disabled={interviewBlocked || describing}
                variant={showSkipLabel ? "ghost" : "default"}
                className="h-11 rounded-lg px-7 text-base"
              >
                {showSkipLabel ? t("skip") : t("next")}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={pending}
                onClick={onSubmit}
                className="h-11 rounded-lg px-7 text-base"
              >
                {pending ? t("submitting") : t("submit")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </LazyMotion>
  );
}
