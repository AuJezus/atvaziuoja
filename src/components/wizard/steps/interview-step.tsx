"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  m,
  useReducedMotion,
} from "motion/react";
import {
  ImagePlus,
  Loader2,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import type {
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
} from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import type { WizardFormValues } from "@/lib/request-schema";
import {
  aggregateCatalogEstimates,
  formatDurationBand,
  formatPriceBand,
  mergeEstimateWithCatalog,
} from "@/lib/estimates";
import { useBandLabels } from "@/lib/use-band-labels";
import { useJobFactLabel } from "@/lib/use-job-fact-label";
import { fileToCompressedDataUrl } from "@/lib/image-data";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";
import { buildJobKey, isJobKeyExtension } from "@/lib/wizard-facts";
import { getRequiredFacts } from "@/config/job-questions";
import { chipItem, chipStagger, softSpring } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type QuickQuestion = {
  factId: string;
  text: string;
  quickReplies: string[];
  allowPhoto: boolean;
};

type Props = {
  values: WizardFormValues;
  errors: FieldErrors<WizardFormValues>;
  register: UseFormRegister<WizardFormValues>;
  setValue: UseFormSetValue<WizardFormValues>;
  textFieldOptions: (name: "description") => {
    onBlur: () => void;
    onChange: () => void;
  };
  needsDescription: boolean;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  onAnsweredCountChange: (count: number) => void;
  onUnavailableChange: (unavailable: boolean) => void;
  /** Back to the job list: the picked job was not what the customer meant. */
  onChangeJob: () => void;
};

const MAX_IMAGES = 5;

/** The model sometimes repeats its question inside `reply`; show it once. */
function composeReply(reply: string, question?: string) {
  const lead = reply.trim();
  const asked = question?.trim();
  if (!asked) return lead;
  if (!lead) return asked;
  const normalize = (value: string) =>
    value.toLocaleLowerCase().replace(/\s+/g, " ");
  if (normalize(lead).includes(normalize(asked))) return lead;
  return `${lead}\n${asked}`;
}

export function InterviewStep({
  values,
  errors,
  register,
  setValue,
  textFieldOptions,
  needsDescription,
  editing,
  onEditingChange,
  onAnsweredCountChange,
  onUnavailableChange,
  onChangeJob,
}: Props) {
  const t = useTranslations("wizard.interview");
  const tCatalog = useTranslations("catalog");
  const tEstimates = useTranslations("wizard.estimates");
  const locale = useLocale();
  const bands = useBandLabels();
  const factLabel = useJobFactLabel();
  const reduce = useReducedMotion();
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  /** Bumped on effect cleanup so Strict Mode's first pass never hits the network. */
  const effectGenRef = useRef(0);
  /** Ignore stale assist responses after a newer send or unmount. */
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  /** Model errors in a row; after two the plain description form takes over. */
  const failuresRef = useRef(0);

  const [input, setInput] = useState("");
  const [question, setQuestion] = useState<QuickQuestion | null>(null);
  const [thinking, setThinking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const images = values.imageUrls ?? [];
  const transcript = values.aiTranscript ?? [];
  const facts = values.aiFacts ?? [];
  const done = Boolean(values.aiDone);
  const showChat = !done || editing;
  const answered = transcript.filter((m) => m.role === "user").length;
  const jobKey = buildJobKey(values.category ?? "", values.problems ?? []);

  const [questionJobKey, setQuestionJobKey] = useState(jobKey);
  if (jobKey !== questionJobKey) {
    setQuestionJobKey(jobKey);
    setQuestion(null);
  }

  useEffect(() => {
    onAnsweredCountChange(answered);
  }, [answered, onAnsweredCountChange]);

  useEffect(() => {
    onUnavailableChange(unavailable);
  }, [unavailable, onUnavailableChange]);

  function scrollChatToBottom(behavior: ScrollBehavior = "smooth") {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }

  // Pin to the latest message whenever the transcript grows, a photo is
  // uploading, or the AI is typing — so images + loading stay at the bottom.
  useEffect(() => {
    if (!showChat) return;
    scrollChatToBottom(reduce ? "auto" : "smooth");
  }, [transcript.length, thinking, uploading, reduce, showChat]);

  // AnimatePresence mounts the chat after "Papildyti", so the ref may be null
  // on the first paint — retry until the panel is there, then jump to the end.
  useEffect(() => {
    if (!editing) return;
    let tries = 0;
    const id = window.setInterval(() => {
      tries += 1;
      if (scrollRef.current) {
        scrollChatToBottom("auto");
        window.clearInterval(id);
      } else if (tries > 20) {
        window.clearInterval(id);
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [editing]);

  /**
   * One error asks for another try. A second in a row means the model is down:
   * switch to the plain form, so "Toliau" is never locked behind a dead chat.
   */
  function failed() {
    failuresRef.current += 1;
    if (failuresRef.current >= 2) {
      setUnavailable(true);
      setNotice(t("aiDisabled"));
    } else {
      setNotice(t("aiFailed"));
    }
  }

  async function send(
    content: string,
    options: {
      imageUrls?: string[];
      /** Photos belonging to this user turn (shown next to the bubble). */
      attachImages?: string[];
      kickoff?: boolean;
      answeredFactId?: string | null;
      /** Overrides for callers that just reset state this same tick. */
      transcript?: WizardFormValues["aiTranscript"];
      facts?: { key: string; label: string; value: string }[];
      assistTurnBase?: number;
    } = {},
  ) {
    const trimmed = content.trim();
    if (!trimmed && !options.kickoff) return;

    const baseTranscript = options.transcript ?? transcript;
    const baseFacts = options.facts ?? facts;
    const answeredFactId = options.answeredFactId ?? question?.factId ?? null;
    const attached = options.attachImages ?? [];
    setNotice(null);
    setInput("");
    setQuestion(null);

    const nextTranscript = trimmed
      ? [
          ...baseTranscript,
          {
            role: "user" as const,
            content: trimmed,
            ...(attached.length ? { imageUrls: attached } : {}),
          },
        ]
      : baseTranscript;
    if (trimmed) {
      setValue("aiTranscript", nextTranscript, { shouldDirty: true });
    }

    // Record the answer under the checklist id immediately so a bad model key
    // cannot make us ask the same question again after a refresh.
    let nextFacts = baseFacts;
    if (trimmed && answeredFactId) {
      const without = baseFacts.filter((fact) => fact.key !== answeredFactId);
      nextFacts = [
        ...without,
        { key: answeredFactId, label: answeredFactId, value: trimmed },
      ];
      setValue("aiFacts", nextFacts, { shouldDirty: true });
    }

    const nextImages = options.imageUrls ?? images;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;
    setThinking(true);

    try {
      const res = await fetch("/api/wizard/assist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...prepareRateLimitBypass(),
        },
        signal: controller.signal,
        body: JSON.stringify({
          category: values.category,
          problems: values.problems,
          messages: nextTranscript,
          imageUrls: nextImages,
          facts: nextFacts,
          answeredFactId,
          kickoff: Boolean(options.kickoff),
          assistTurnBase:
            options.assistTurnBase ?? values.aiAssistTurnBase ?? 0,
          locale,
        }),
      });

      if (requestId !== requestIdRef.current) return;

      if (res.status === 503) {
        setUnavailable(true);
        setNotice(t("aiDisabled"));
        return;
      }

      if (res.status === 429) {
        setNotice(t("aiRateLimited"));
        return;
      }

      const data = (await res.json()) as {
        error?: string;
        assist?: {
          offTopic: boolean;
          reply: string;
          question: QuickQuestion | null;
          facts: { key: string; label: string; value: string }[];
          done: boolean;
          summary: string;
          summaryLt: string;
          priceFrom: number | null;
          priceTo: number | null;
          durationFrom: number | null;
          durationTo: number | null;
          durationUnit: "hours" | "days" | null;
        };
      };

      if (requestId !== requestIdRef.current) return;

      if (!res.ok || !data.assist) {
        failed();
        return;
      }

      failuresRef.current = 0;
      const assist = data.assist;
      // A kickoff turn answers nothing, so an acknowledgement ("Ačiū už
      // atsakymą") would be thanking the customer for the previous job.
      const replyText = options.kickoff
        ? (assist.question?.text?.trim() ?? "") || assist.reply.trim()
        : composeReply(assist.reply, assist.question?.text);

      setValue(
        "aiTranscript",
        [...nextTranscript, { role: "assistant" as const, content: replyText }],
        { shouldDirty: true },
      );

      if (assist.offTopic) {
        setQuestion(assist.question);
        return;
      }

      setValue("aiFacts", assist.facts ?? [], { shouldDirty: true });
      setQuestion(assist.question);

      if (assist.summary) {
        setValue("aiSummary", assist.summary, { shouldDirty: true });
        setValue("aiSummaryLt", assist.summaryLt || assist.summary, {
          shouldDirty: true,
        });
      }
      setValue("aiPriceFrom", assist.priceFrom);
      setValue("aiPriceTo", assist.priceTo);
      setValue("aiDurationFrom", assist.durationFrom);
      setValue("aiDurationTo", assist.durationTo);
      setValue("aiDurationUnit", assist.durationUnit);

      if (assist.done) {
        const catalog = aggregateCatalogEstimates(
          values.category,
          values.problems ?? [],
        );
        const merged = mergeEstimateWithCatalog(
          {
            priceFrom: assist.priceFrom,
            priceTo: assist.priceTo,
            durationFrom: assist.durationFrom,
            durationTo: assist.durationTo,
            durationUnit: assist.durationUnit,
          },
          catalog,
        );
        setValue("aiPriceFrom", merged.priceFrom ?? assist.priceFrom);
        setValue("aiPriceTo", merged.priceTo ?? assist.priceTo);
        setValue("aiDurationFrom", merged.durationFrom ?? assist.durationFrom);
        setValue("aiDurationTo", merged.durationTo ?? assist.durationTo);
        setValue(
          "aiDurationUnit",
          merged.durationUnit ?? assist.durationUnit,
        );
        setValue("estimatedPriceFrom", merged.priceFrom ?? null);
        setValue("estimatedPriceTo", merged.priceTo ?? null);
        setValue("estimatedDurationFrom", merged.durationFrom ?? null);
        setValue("estimatedDurationTo", merged.durationTo ?? null);
        setValue("estimatedDurationUnit", merged.durationUnit ?? null);
        // The describe-step schema still wants a description when the
        // catch-all job is selected; the brief satisfies it.
        if (!values.description?.trim() && assist.summary) {
          setValue("description", assist.summary, { shouldDirty: true });
        }
        setValue("aiDone", true, { shouldDirty: true });
        onEditingChange(false);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (requestId !== requestIdRef.current) return;
      failed();
    } finally {
      if (requestId === requestIdRef.current) setThinking(false);
    }
  }

  // Start, resume, or restart when the selected job changes.
  // Kickoff is deferred to a macrotask so React Strict Mode's first pass
  // (effect → cleanup → effect) never reaches the network twice.
  useEffect(() => {
    const gen = ++effectGenRef.current;
    let timer: ReturnType<typeof setTimeout> | undefined;

    if (jobKey && !unavailable) {
      const previous = values.aiJobKey ?? "";
      let overrides:
        | {
            transcript: { role: "user" | "assistant"; content: string }[];
            facts: { key: string; label: string; value: string }[];
            assistTurnBase: number;
          }
        | undefined;
      let shouldKickoff = false;

      if (previous && previous !== jobKey) {
        // Job selection changed after Atgal — do not keep a chat about old work.
        // Handle even when aiDone is true (estimate card from the previous job).
        const extended = isJobKeyExtension(previous, jobKey);
        const stillRequired = new Set(
          getRequiredFacts(values.category ?? "", values.problems ?? []).map(
            (fact) => fact.id,
          ),
        );

        setValue("aiJobKey", jobKey, { shouldDirty: true });
        setValue("aiDone", false, { shouldDirty: true });
        setValue("aiSummary", "", { shouldDirty: true });
        setValue("aiSummaryLt", "", { shouldDirty: true });
        setValue("aiPriceFrom", null);
        setValue("aiPriceTo", null);
        setValue("aiDurationFrom", null);
        setValue("aiDurationTo", null);
        setValue("aiDurationUnit", null);
        onEditingChange(false);

        const keptFacts = extended
          ? facts.filter((fact) => stillRequired.has(fact.key))
          : [];
        // Keep the prior conversation when only adding jobs (including after
        // a finished estimate). Drop a trailing unanswered assistant question
        // so the kickoff does not duplicate it. Turn-cap uses aiAssistTurnBase
        // so the old length cannot auto-finish the new segment.
        let keptTranscript = extended ? [...transcript] : [];
        if (
          keptTranscript.length &&
          keptTranscript[keptTranscript.length - 1]?.role === "assistant"
        ) {
          keptTranscript = keptTranscript.slice(0, -1);
        }

        const turnBase = keptTranscript.filter(
          (message) => message.role === "assistant",
        ).length;
        setValue("aiAssistTurnBase", turnBase, { shouldDirty: true });
        setValue("aiFacts", keptFacts, { shouldDirty: true });
        setValue("aiTranscript", keptTranscript, { shouldDirty: true });
        if (!extended) {
          if (values.description && values.description === values.aiSummary) {
            setValue("description", "", { shouldDirty: true });
          }
        }

        overrides = {
          transcript: keptTranscript,
          facts: keptFacts,
          assistTurnBase: turnBase,
        };
        shouldKickoff = true;
      } else if (!done) {
        if (!previous) {
          setValue("aiJobKey", jobKey, { shouldDirty: true });
          setValue("aiAssistTurnBase", 0, { shouldDirty: true });
        }
        const last = transcript[transcript.length - 1];
        shouldKickoff = transcript.length === 0 || last?.role === "user";
      }

      if (shouldKickoff) {
        timer = setTimeout(() => {
          if (gen !== effectGenRef.current) return;
          void send("", {
            kickoff: true,
            transcript: overrides?.transcript,
            facts: overrides?.facts,
            assistTurnBase: overrides?.assistTurnBase,
          });
        }, 0);
      }
    }

    return () => {
      if (timer) clearTimeout(timer);
      effectGenRef.current += 1;
      abortRef.current?.abort();
      requestIdRef.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobKey]);

  async function onFilesSelected(files: FileList | null) {
    if (!files?.length) return;
    setNotice(null);
    const remaining = MAX_IMAGES - images.length;
    const batch = Array.from(files).slice(0, remaining);
    if (!batch.length) {
      setNotice(t("maxImages", { count: MAX_IMAGES }));
      return;
    }

    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of batch) {
        try {
          uploaded.push(await fileToCompressedDataUrl(file));
        } catch {
          setNotice(t("uploadFailed"));
        }
      }
      if (!uploaded.length) return;
      const nextImages = [...images, ...uploaded];
      setValue("imageUrls", nextImages, { shouldDirty: true });
      if (!done || editing) {
        void send(t("photoSent", { count: uploaded.length }), {
          imageUrls: nextImages,
          attachImages: uploaded,
        });
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function removeImage(url: string) {
    setValue(
      "imageUrls",
      images.filter((item) => item !== url),
      { shouldDirty: true },
    );
    setValue(
      "aiTranscript",
      transcript.map((message) => {
        if (!message.imageUrls?.includes(url)) return message;
        const next = message.imageUrls.filter((item) => item !== url);
        return {
          ...message,
          imageUrls: next.length ? next : undefined,
        };
      }),
      { shouldDirty: true },
    );
  }

  const attachedImageUrls = new Set(
    transcript.flatMap((message) => message.imageUrls ?? []),
  );
  /** Older drafts stored photos only on the form — keep those at the bottom. */
  const orphanImages = images.filter((url) => !attachedImageUrls.has(url));

  const price = formatPriceBand(
    values.aiPriceFrom ?? values.estimatedPriceFrom ?? undefined,
    values.aiPriceTo ?? values.estimatedPriceTo ?? undefined,
    bands,
  );
  const duration = formatDurationBand(
    values.aiDurationFrom ?? values.estimatedDurationFrom ?? undefined,
    values.aiDurationTo ?? values.estimatedDurationTo ?? undefined,
    values.aiDurationUnit ?? values.estimatedDurationUnit ?? undefined,
    bands,
  );

  // What the questions are about, with a way out if it is the wrong job.
  const pickedJobs =
    values.category && values.category !== "nezinau"
      ? (values.problems ?? [])
          .map((id) => {
            const key = `problems.${values.category}.${id}`;
            return tCatalog.has(key) ? tCatalog(key) : "";
          })
          .filter(Boolean)
          .join(", ")
      : "";

  // AI unreachable: fall back to the plain description + photos form.
  if (unavailable) {
    return (
      <section>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
          {t("fallbackTitle")}
        </h1>
        <p className="mt-2 text-[var(--ink-muted)]">{t("fallbackLead")}</p>

        <Field className="mt-6" data-invalid={Boolean(errors.description) || undefined}>
          <FieldLabel htmlFor="description">
            {needsDescription ? t("descriptionRequired") : t("descriptionOptional")}
          </FieldLabel>
          <Textarea
            {...register("description", textFieldOptions("description"))}
            id="description"
            aria-invalid={Boolean(errors.description)}
            placeholder={t("descriptionPlaceholder")}
            rows={5}
          />
          <FieldError errors={[errors.description]} />
        </Field>

        <PhotoStrip
          images={images}
          uploading={uploading}
          onAdd={() => fileRef.current?.click()}
          onRemove={removeImage}
          addLabel={t("addPhoto")}
          removeLabel={t("removePhoto")}
          label={t("photosLabel")}
          hint={t("photosHint")}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => onFilesSelected(e.target.files)}
        />
        {notice ? (
          <p className="mt-3 text-xs text-[var(--ink-muted)]">{notice}</p>
        ) : null}
      </section>
    );
  }

  return (
    <section>
      <AnimatePresence mode="wait" initial={false}>
        {done && !editing ? (
          <m.div
            key="result"
            initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={softSpring}
          >
            <div className="flex items-center gap-2 text-sm font-medium text-[var(--pine)]">
              <Sparkles className="size-4" />
              {t("resultBadge")}
            </div>
            <h1 className="mt-2 font-heading text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
              {t("resultTitle")}
            </h1>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <EstimateTile label={t("priceLabel")} value={price ?? t("noEstimate")} />
              <EstimateTile
                label={t("durationLabel")}
                value={duration ?? t("noEstimate")}
              />
            </div>

            {values.aiSummary ? (
              <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3">
                <p className="text-sm font-medium text-[var(--ink)]">
                  {t("summaryLabel")}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">
                  {values.aiSummary}
                </p>
              </div>
            ) : null}

            {facts.length ? (
              <dl className="mt-4 grid gap-2 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm">
                {facts.map((fact) => (
                  <div
                    key={fact.key}
                    className="flex flex-wrap gap-x-2 gap-y-0.5"
                  >
                    <dt className="text-[var(--ink-muted)]">
                      {factLabel(values.category ?? "", fact.key, fact.label, {
                        withProblem: (values.problems ?? []).length > 1,
                      })}
                      :
                    </dt>
                    <dd className="font-medium text-[var(--ink)]">
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {images.length ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {images.map((url) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={url}
                    src={url}
                    alt=""
                    className="size-16 rounded-xl border border-[var(--line)] object-cover"
                  />
                ))}
              </div>
            ) : null}

            <p className="mt-4 text-xs leading-relaxed text-[var(--ink-muted)]">
              {tEstimates("disclaimer")}
            </p>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-3"
              onClick={() => {
                onEditingChange(true);
                setQuestion(null);
              }}
            >
              {t("addMore")}
            </Button>
          </m.div>
        ) : (
          <m.div
            key="chat"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0, y: -12 }}
            transition={softSpring}
          >
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
              {t("title")}
            </h1>
            <p className="mt-2 text-[var(--ink-muted)]">{t("lead")}</p>

            {pickedJobs ? (
              <p className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-[var(--ink)]">
                <span className="text-[var(--ink-muted)]">{t("jobLabel")}</span>
                <span className="font-medium">{pickedJobs}</span>
                <button
                  type="button"
                  onClick={onChangeJob}
                  className="font-medium text-[var(--pine)] underline underline-offset-2"
                >
                  {t("changeJob")}
                </button>
              </p>
            ) : null}

            <div className="mt-5 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--card)] shadow-[0_18px_50px_-38px_rgba(36,21,54,0.5)]">
              <div className="relative">
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 z-10 h-6 bg-gradient-to-b from-white to-transparent"
                  aria-hidden
                />
                <div
                  ref={scrollRef}
                  className="max-h-[19rem] space-y-3 overflow-y-auto px-3 py-4 sm:px-4"
                >
                {transcript.map((message, index) => (
                  <div
                    key={`${message.role}-${index}`}
                    className={cn(
                      "flex items-end gap-2",
                      message.role === "user" && "justify-end",
                    )}
                  >
                    {message.role === "assistant" ? <AssistantAvatar /> : null}
                    <div
                      className={cn(
                        "flex max-w-[80%] flex-col gap-2",
                        message.role === "user" ? "items-end" : "items-start",
                      )}
                    >
                      {message.content ? (
                        <div
                          className={cn(
                            "whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                            message.role === "user"
                              ? "rounded-br-md bg-[var(--primary)] text-[var(--primary-foreground)]"
                              : "rounded-bl-md bg-[var(--surface)] text-[var(--ink)]",
                          )}
                        >
                          {message.content}
                        </div>
                      ) : null}
                      {message.imageUrls?.length ? (
                        <div
                          className={cn(
                            "flex flex-wrap gap-2",
                            message.role === "user" && "justify-end",
                          )}
                        >
                          {message.imageUrls.map((url) => (
                            <div key={url} className="relative">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={url}
                                alt=""
                                className={cn(
                                  "size-20 rounded-2xl border border-[var(--line)] object-cover",
                                  message.role === "user"
                                    ? "rounded-br-md"
                                    : "rounded-bl-md",
                                )}
                              />
                              {message.role === "user" ? (
                                <button
                                  type="button"
                                  onClick={() => removeImage(url)}
                                  className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white transition hover:bg-black"
                                  aria-label={t("removePhoto")}
                                >
                                  <X className="size-3" />
                                </button>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}

                {orphanImages.length ? (
                  <div className="flex flex-wrap justify-end gap-2 pl-10">
                    {orphanImages.map((url) => (
                      <div key={url} className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt=""
                          className="size-20 rounded-2xl rounded-br-md border border-[var(--line)] object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(url)}
                          className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white transition hover:bg-black"
                          aria-label={t("removePhoto")}
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}

                {uploading ? (
                  <div className="flex justify-end pl-10">
                    <div className="flex items-center gap-2 rounded-2xl rounded-br-md bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink-muted)]">
                      <Loader2 className="size-3.5 animate-spin" />
                      {t("photosHint")}
                    </div>
                  </div>
                ) : null}

                {thinking ? (
                  <div className="flex items-end gap-2">
                    <AssistantAvatar />
                    <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-[var(--surface)] px-3.5 py-3">
                      <TypingDot delay="0ms" />
                      <TypingDot delay="150ms" />
                      <TypingDot delay="300ms" />
                      <span className="sr-only">{t("thinking")}</span>
                    </div>
                  </div>
                ) : null}
                </div>
              </div>

              <div className="border-t border-[var(--line)] bg-[var(--surface)]/60 px-3 py-3 sm:px-4">
                {question?.quickReplies?.length && !thinking ? (
                  <m.div
                    className="mb-3 flex flex-wrap gap-2"
                    variants={chipStagger}
                    initial={reduce ? false : "hidden"}
                    animate="show"
                  >
                    {question.quickReplies.map((reply) => (
                      <m.button
                        key={reply}
                        type="button"
                        variants={reduce ? undefined : chipItem}
                        onClick={() => void send(reply)}
                        className="rounded-lg border border-[var(--pine)]/25 bg-[var(--card)] px-3.5 py-1.5 text-sm font-medium text-[var(--pine)] transition hover:border-[var(--pine)]/60 hover:bg-[var(--pine-soft)]"
                      >
                        {reply}
                      </m.button>
                    ))}
                  </m.div>
                ) : null}

                <div className="flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--card)] py-1 pl-1 pr-1 transition focus-within:border-[var(--pine)]/40 focus-within:ring-4 focus-within:ring-[var(--pine)]/10">
                  <button
                    type="button"
                    disabled={uploading || images.length >= MAX_IMAGES}
                    onClick={() => fileRef.current?.click()}
                    aria-label={t("addPhoto")}
                    title={t("addPhoto")}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition hover:bg-[var(--pine-soft)] hover:text-[var(--pine)] disabled:opacity-40"
                  >
                    {uploading ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ImagePlus className="size-4" />
                    )}
                  </button>
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={t("placeholder")}
                    aria-label={t("placeholder")}
                    className="min-w-0 flex-1 bg-transparent px-1 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]/70"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void send(input);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={thinking || !input.trim()}
                    onClick={() => void send(input)}
                    aria-label={t("send")}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] transition hover:opacity-90 disabled:bg-[var(--line)] disabled:text-[var(--ink-muted)]"
                  >
                    <Send className="size-4" />
                  </button>
                </div>
              </div>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => onFilesSelected(e.target.files)}
            />

            <p className="mt-2.5 px-1 text-xs text-[var(--ink-muted)]">
              {notice ?? t("photosHint")}
            </p>
          </m.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function AssistantAvatar() {
  return (
    <div
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--pine-soft)] text-[var(--pine)]"
      aria-hidden
    >
      <Sparkles className="size-4" />
    </div>
  );
}

function TypingDot({ delay }: { delay: string }) {
  return (
    <span
      className="size-1.5 animate-bounce rounded-full bg-[var(--ink-muted)]/50"
      style={{ animationDelay: delay }}
    />
  );
}

function EstimateTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--pine)]/20 bg-[var(--pine-soft)]/60 px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-[var(--pine)]">
        {label}
      </p>
      <p className="mt-1 font-heading text-xl font-extrabold text-[var(--ink)]">
        {value}
      </p>
    </div>
  );
}

function PhotoStrip({
  images,
  uploading,
  onAdd,
  onRemove,
  addLabel,
  removeLabel,
  label,
  hint,
}: {
  images: string[];
  uploading: boolean;
  onAdd: () => void;
  onRemove: (url: string) => void;
  addLabel: string;
  removeLabel: string;
  label: string;
  hint: string;
}) {
  return (
    <Field className="mt-5">
      <FieldLabel>{label}</FieldLabel>
      <p className="mb-2 text-xs text-[var(--ink-muted)]">{hint}</p>
      <div className="flex flex-wrap gap-2">
        {images.map((url) => (
          <div
            key={url}
            className="relative size-20 overflow-hidden rounded-xl border border-[var(--line)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="size-full object-cover" />
            <button
              type="button"
              onClick={() => onRemove(url)}
              className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"
              aria-label={removeLabel}
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
        {images.length < MAX_IMAGES ? (
          <button
            type="button"
            disabled={uploading}
            onClick={onAdd}
            className="flex size-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--line)] bg-[var(--card)] text-[var(--ink-muted)] hover:border-[var(--pine)]/50"
          >
            {uploading ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <ImagePlus className="size-5" />
            )}
            <span className="text-[10px]">{addLabel}</span>
          </button>
        ) : null}
      </div>
    </Field>
  );
}
