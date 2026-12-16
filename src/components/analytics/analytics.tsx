"use client";

import { useEffect } from "react";
import {
  analyticsEnabled,
  loadAnalytics,
  setSharedProps,
  track,
} from "@/lib/analytics";

type Props = {
  /** The fixer dashboard: page views only, tagged with the fixer's id. */
  dashboard?: { proId: string; isTest: boolean };
};

/** A tap on a phone, email or WhatsApp link is a lead we would not see otherwise. */
function contactMethod(href: string) {
  if (href.startsWith("tel:")) return "phone";
  if (href.startsWith("mailto:")) return "email";
  if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) return "whatsapp";
  return null;
}

/** Starts analytics once the browser is idle, after the page is usable. */
export function Analytics({ dashboard }: Props) {
  const proId = dashboard?.proId;
  const isTest = dashboard?.isTest;

  useEffect(() => {
    if (!analyticsEnabled() || proId) return;
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      const method = link && contactMethod(link.getAttribute("href") ?? "");
      if (!method) return;
      track("contact_clicked", {
        method,
        page: window.location.pathname.replace(
          /\/(uzklausa|request|zayavka)\/[^/]+/,
          "/$1/[code]",
        ),
      });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [proId]);

  useEffect(() => {
    if (!analyticsEnabled()) return;
    setSharedProps(
      proId
        ? { area: "dashboard", pro_id: proId, is_test: Boolean(isTest) }
        : { area: "site" },
    );
    const start = () => void loadAnalytics({ minimal: Boolean(proId) });
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(start, 2000);
    return () => clearTimeout(id);
  }, [proId, isTest]);

  return null;
}
