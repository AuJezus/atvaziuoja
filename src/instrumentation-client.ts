import { captureAttribution } from "@/lib/attribution";

// Runs before hydration on every full page load, so the landing URL and
// referrer are still the ones the visitor arrived with.
try {
  captureAttribution();
} catch {
  // Attribution is best-effort; never break the page over it.
}
