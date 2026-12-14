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
