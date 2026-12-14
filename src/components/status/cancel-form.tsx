"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { cancelReasons } from "@/config/catalog";
import { cancelRequestAction } from "@/lib/actions";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CancelForm({ publicCode }: { publicCode: string }) {
  const t = useTranslations("cancelForm");
  const tReasons = useTranslations("catalog.cancelReasons");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("persigalvojau");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <Button
        type="button"
        variant="outline"
        className="rounded-lg"
        onClick={() => setOpen(true)}
      >
        {t("button")}
      </Button>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
      <p className="text-sm font-medium text-[var(--ink)]">{t("why")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {cancelReasons.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setReason(item.id)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-sm",
              reason === item.id
                ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                : "border-[var(--line)]",
            )}
          >
            {tReasons(item.id)}
          </button>
        ))}
      </div>
      {error && (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={() => setOpen(false)}
        >
          {t("no")}
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="rounded-lg"
          disabled={pending}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              prepareRateLimitBypass();
              const fd = new FormData();
              fd.set("publicCode", publicCode);
              // Store the Lithuanian label so ops always read one language
              fd.set(
                "reason",
                cancelReasons.find((r) => r.id === reason)?.label ?? reason,
              );
              const result = await cancelRequestAction(fd);
              if (result?.error) {
                setError(t.has(result.error) ? t(result.error) : result.error);
              }
            });
          }}
        >
          {pending ? t("cancelling") : t("confirm")}
        </Button>
      </div>
    </div>
  );
}
