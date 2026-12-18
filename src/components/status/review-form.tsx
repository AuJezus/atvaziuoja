"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Star } from "lucide-react";
import { reportProblemAction, submitReviewAction } from "@/lib/actions";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STARS = [1, 2, 3, 4, 5];

/** Stars as text for screen readers and as icons for everyone else. */
export function StarRow({
  rating,
  label,
  className,
}: {
  rating: number;
  label: string;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={label}
      className={cn("inline-flex gap-0.5", className)}
    >
      {STARS.map((star) => (
        <Star
          key={star}
          aria-hidden
          className={cn(
            "size-5",
            star <= rating
              ? "fill-[var(--star,#f5a524)] text-[var(--star,#f5a524)]"
              : "text-[var(--line)]",
          )}
        />
      ))}
    </span>
  );
}

/** The customer rates a finished job on their status page. */
export function ReviewForm({
  publicCode,
  who,
  authorName,
}: {
  publicCode: string;
  /** The fixer's name, when we have one. */
  who: string | null;
  /** The first name the review will be shown with. */
  authorName: string;
}) {
  const t = useTranslations("status");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const send = () => {
    setError(null);
    startTransition(async () => {
      prepareRateLimitBypass();
      const fd = new FormData();
      fd.set("publicCode", publicCode);
      fd.set("rating", String(rating));
      fd.set("text", text);
      const result = await submitReviewAction(fd);
      if (result && "error" in result) {
        const key = `reviewErrors.${result.error}`;
        setError(t.has(key) ? t(key) : t("reviewErrors.saveFailed"));
      }
    });
  };

  return (
    <div className="rounded-xl border border-[var(--pine)]/30 bg-[var(--pine-soft)] p-5 sm:p-6">
      <p className="font-heading text-xl font-extrabold text-[var(--ink)]">
        {t("reviewTitle")}
      </p>
      <p className="mt-1 text-[var(--ink)]">
        {who ? t("reviewLead", { who }) : t("reviewLeadNoName")}
      </p>
      <div
        role="radiogroup"
        aria-label={t("reviewStars")}
        className="mt-4 flex gap-1"
        onMouseLeave={() => setHover(0)}
      >
        {STARS.map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={rating === star}
            aria-label={t("reviewStar", { count: star })}
            disabled={pending}
            onClick={() => setRating(star)}
            onMouseEnter={() => setHover(star)}
            className="flex size-12 items-center justify-center rounded-lg transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pine)]"
          >
            <Star
              aria-hidden
              className={cn(
                "size-9",
                star <= (hover || rating)
                  ? "fill-[var(--star,#f5a524)] text-[var(--star,#f5a524)]"
                  : "text-[var(--ink-muted)]",
              )}
            />
          </button>
        ))}
      </div>
      <label className="mt-4 block text-sm text-[var(--ink-muted)]">
        {t("reviewTextLabel")}
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={3}
          maxLength={1000}
          placeholder={t("reviewTextPlaceholder")}
          className="mt-1 block w-full rounded-lg border border-[var(--line)] bg-white p-3 text-base text-[var(--ink)]"
        />
      </label>
      {authorName && (
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          {t("reviewPublicNote", { name: authorName })}
        </p>
      )}
      {error && (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <Button
        type="button"
        size="lg"
        className="mt-4 rounded-lg"
        disabled={pending || rating === 0}
        onClick={send}
      >
        {pending ? t("reviewSaving") : t("reviewSend")}
      </Button>
    </div>
  );
}

/** "Something wrong?": the pro did not come, or the job was not done. */
export function ReportProblem({
  publicCode,
  kinds,
}: {
  publicCode: string;
  kinds: ("no_show" | "not_done")[];
}) {
  const t = useTranslations("status");
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const report = (kind: "no_show" | "not_done") => {
    setError(null);
    startTransition(async () => {
      prepareRateLimitBypass();
      const fd = new FormData();
      fd.set("publicCode", publicCode);
      fd.set("kind", kind);
      const result = await reportProblemAction(fd);
      if (result && "error" in result) {
        const key = `reviewErrors.${result.error}`;
        setError(t.has(key) ? t(key) : t("reviewErrors.saveFailed"));
      } else {
        setSent(true);
      }
    });
  };

  if (sent) {
    return (
      <p className="text-sm font-medium text-[var(--ink)]" role="status">
        {t("reportSent")}
      </p>
    );
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm font-medium text-[var(--ink-muted)] underline underline-offset-4"
      >
        {t("reportToggle")}
      </button>
    );
  }
  return (
    <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
      <p className="text-sm text-[var(--ink-muted)]">{t("reportHint")}</p>
      {error && (
        <p className="mt-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {kinds.map((kind) => (
          <Button
            key={kind}
            type="button"
            variant="outline"
            className="rounded-lg"
            disabled={pending}
            onClick={() => report(kind)}
          >
            {t(kind === "no_show" ? "reportNoShow" : "reportNotDone")}
          </Button>
        ))}
      </div>
    </div>
  );
}
