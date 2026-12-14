"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const SEND_TO = "AW-18343191715/eaVtCIyA-d4cEKPJ26pE";

/**
 * Fires the Google Ads "Submit lead form" conversion once after a successful
 * request submit (status page with ?submitted=1). Strips the query param and
 * records the code in sessionStorage so refresh / back does not re-count.
 */
export function GoogleAdsLeadConversion({ code }: { code: string }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("submitted") !== "1") return;

    url.searchParams.delete("submitted");
    const clean =
      url.pathname + (url.searchParams.toString() ? `?${url.searchParams}` : "");
    window.history.replaceState({}, "", clean);

    const trackedKey = `atv:tracked:request:${code}`;
    if (!sessionStorage.getItem(trackedKey)) {
      sessionStorage.setItem(trackedKey, "1");
      track("request_submitted");
    }

    const storageKey = `gtag:lead:${code}`;
    if (sessionStorage.getItem(storageKey)) return;

    const fire = () => {
      if (typeof window.gtag !== "function") return false;
      window.gtag("event", "conversion", { send_to: SEND_TO });
      sessionStorage.setItem(storageKey, "1");
      return true;
    };

    if (fire()) return;

    const started = Date.now();
    const id = window.setInterval(() => {
      if (fire() || Date.now() - started > 5_000) {
        window.clearInterval(id);
      }
    }, 50);

    return () => window.clearInterval(id);
  }, [code]);

  return null;
}
