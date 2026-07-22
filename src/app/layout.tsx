import type { ReactNode } from "react";

/**
 * Pass-through root layout so non-localized routes (e.g. /admin) can live
 * alongside app/[locale]. Localized pages keep their own <html> in the
 * locale layout; admin provides its own.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
