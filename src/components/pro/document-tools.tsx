"use client";

import { useState } from "react";
import { Check, Copy, Printer } from "lucide-react";

export function PrintButton({
  label = "Spausdinti / PDF",
}: {
  label?: string;
}) {
  return (
    <button type="button" onClick={() => window.print()} className="pro-btn">
      <Printer aria-hidden className="size-4" />
      {label}
    </button>
  );
}

export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="pro-btn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        } catch {
          // Clipboard can be blocked; the link is also shown as text.
        }
      }}
    >
      {copied ? (
        <Check aria-hidden className="size-4" />
      ) : (
        <Copy aria-hidden className="size-4" />
      )}
      <span aria-live="polite">
        {copied ? "Nukopijuota" : "Kopijuoti nuorodą"}
      </span>
    </button>
  );
}

/** One line of payment details with a button that copies its value. */
export function CopyValue({
  label,
  value,
  copy,
}: {
  label: string;
  value: string;
  /** What lands in the clipboard when it differs from what is shown. */
  copy?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-xs text-[var(--pro-muted)]">{label}</p>
        <p className="font-bold break-words">{value}</p>
      </div>
      <button
        type="button"
        className="pro-btn pro-btn-sm shrink-0"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(copy ?? value);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
          } catch {
            // Clipboard can be blocked; the value stays readable as text.
          }
        }}
      >
        {copied ? (
          <Check aria-hidden className="size-4" />
        ) : (
          <Copy aria-hidden className="size-4" />
        )}
        <span aria-live="polite">{copied ? "Nukopijuota" : "Kopijuoti"}</span>
      </button>
    </div>
  );
}
