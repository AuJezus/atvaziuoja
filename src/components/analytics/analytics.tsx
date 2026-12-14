"use client";

import { useEffect } from "react";
import { analyticsEnabled, loadAnalytics } from "@/lib/analytics";

/** Starts analytics once the browser is idle, after the page is usable. */
export function Analytics() {
  useEffect(() => {
    if (!analyticsEnabled()) return;
    const start = () => void loadAnalytics();
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(start, 2000);
    return () => clearTimeout(id);
  }, []);

  return null;
}
