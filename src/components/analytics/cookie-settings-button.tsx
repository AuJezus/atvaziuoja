"use client";

import { openConsentBanner } from "@/lib/consent";

export function CookieSettingsButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={openConsentBanner}
      className="inline-block cursor-pointer py-2 text-left hover:text-[var(--ink)]"
    >
      {label}
    </button>
  );
}
