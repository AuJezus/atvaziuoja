"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  CONSENT_OPEN_EVENT,
  readConsent,
  writeConsent,
  type ConsentChoice,
} from "@/lib/consent";
import { track } from "@/lib/analytics";

/**
 * Non-blocking consent card. Accept and reject are equally prominent, and no
 * non-essential cookie is set until the visitor accepts. Kept short on
 * phones so it does not sit on top of the page's main button.
 */
export function CookieConsent() {
  const t = useTranslations("consent");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Mount-only read of localStorage; rendering on the server would flash
    // the banner for visitors who already chose.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (readConsent() === null) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
  }, []);

  if (!open) return null;

  function choose(choice: ConsentChoice) {
    const previous = readConsent();
    writeConsent(choice);
    window.gtag?.("consent", "update", {
      ad_storage: choice,
      ad_user_data: choice,
      ad_personalization: choice,
      analytics_storage: choice,
    });
    track("consent_choice", { choice });
    setOpen(false);
    // Analytics picks its storage mode at start-up, so a changed choice needs
    // a fresh page to take effect (also clears cookies' use after a withdrawal).
    if (previous !== null && previous !== choice) window.location.reload();
  }

  return (
    <div
      role="dialog"
      aria-label={t("title")}
      className="site-dark fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3 shadow-[0_20px_60px_-20px_rgba(36,21,54,0.45)] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:mx-0 sm:p-4"
    >
      <p className="text-sm font-semibold text-[var(--ink)] max-sm:sr-only">
        {t("title")}
      </p>
      <p className="text-xs leading-snug text-[var(--ink-muted)] sm:mt-1 sm:text-sm sm:leading-relaxed">
        {t("text")}{" "}
        <Link
          href="/privatumas"
          className="font-medium text-[var(--pine)] underline underline-offset-2"
        >
          {t("more")}
        </Link>
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-3">
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-lg sm:h-11"
          onClick={() => choose("denied")}
        >
          {t("reject")}
        </Button>
        <Button
          type="button"
          className="h-10 rounded-lg sm:h-11"
          onClick={() => choose("granted")}
        >
          {t("accept")}
        </Button>
      </div>
    </div>
  );
}
