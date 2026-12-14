import { z } from "zod";

/**
 * Where a request came from, read once from the landing URL and referrer.
 * Kept in memory only (no cookie or storage), so it needs no consent and is
 * lost on a full reload — a missing value just shows as "unknown" in admin.
 */
export type Attribution = {
  /** utm_source, or a label derived from the click id / referrer. */
  source: string;
  medium: string | null;
  campaign: string | null;
  referrerHost: string | null;
  landingPath: string | null;
};

const clean = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    // Printable characters only — this ends up in the admin panel.
    .regex(/^[^\u0000-\u001f\u007f<>]*$/);

export const attributionSchema = z.object({
  source: clean(60).min(1),
  medium: clean(60).nullable(),
  campaign: clean(120).nullable(),
  referrerHost: clean(120).nullable(),
  landingPath: clean(300).nullable(),
});

const REFERRER_SOURCES: [RegExp, string][] = [
  [/(^|\.)google\./, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)yandex\./, "yandex"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(t\.me|telegram\.org)$/, "telegram"],
  [/(^|\.)reddit\.com$/, "reddit"],
  [/(^|\.)linkedin\.com$/, "linkedin"],
];

const AD_CLICK_IDS = ["gclid", "gbraid", "wbraid"];

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}

export function readAttribution(input: {
  search: string;
  referrer: string;
  pathname: string;
  ownHost: string;
}): Attribution {
  const params = new URLSearchParams(input.search);
  const param = (name: string) =>
    params.get(name)?.trim().slice(0, 120) || null;

  const ownHost = input.ownHost.toLowerCase().replace(/^www\./, "");
  const refHost = hostOf(input.referrer);
  const referrerHost = refHost && refHost !== ownHost ? refHost : null;

  const utmSource = param("utm_source");
  const paidClick = AD_CLICK_IDS.some((id) => params.has(id));
  const fromReferrer = referrerHost
    ? (REFERRER_SOURCES.find(([pattern]) => pattern.test(referrerHost))?.[1] ??
      referrerHost)
    : null;

  let source: string;
  let medium = param("utm_medium");
  if (utmSource) {
    source = utmSource.toLowerCase().slice(0, 60);
  } else if (paidClick) {
    source = "google";
    medium ??= "cpc";
  } else if (fromReferrer) {
    source = fromReferrer.slice(0, 60);
    medium ??= fromReferrer === referrerHost ? "referral" : "organic";
  } else {
    source = "direct";
  }

  return {
    source,
    medium: medium ? medium.toLowerCase().slice(0, 60) : null,
    campaign: param("utm_campaign"),
    referrerHost: referrerHost?.slice(0, 120) ?? null,
    landingPath: input.pathname.slice(0, 300) || null,
  };
}

declare global {
  interface Window {
    __atvAttribution?: Attribution;
  }
}

/** Call once per page load, before any client-side navigation. */
export function captureAttribution() {
  if (typeof window === "undefined" || window.__atvAttribution) return;
  window.__atvAttribution = readAttribution({
    search: window.location.search,
    referrer: document.referrer,
    pathname: window.location.pathname,
    ownHost: window.location.hostname,
  });
}

export function getAttribution(): Attribution | null {
  if (typeof window === "undefined") return null;
  return window.__atvAttribution ?? null;
}

/** "facebook / vilnius-pilaite" style label for the admin panel. */
export function attributionLabel(row: {
  source: string | null;
  sourceMedium: string | null;
  sourceCampaign: string | null;
}): string {
  if (!row.source) return "unknown";
  const head =
    row.sourceMedium && row.sourceMedium !== "organic"
      ? `${row.source} (${row.sourceMedium})`
      : row.source;
  return row.sourceCampaign ? `${head} / ${row.sourceCampaign}` : head;
}

/** Percent-encoded Cyrillic paths read badly; decode when it is safe to. */
export function readablePath(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}
