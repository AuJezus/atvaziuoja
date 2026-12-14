import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export function getAppUrl() {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;

  const vercel = process.env.VERCEL_URL?.replace(/\/$/, "");
  if (vercel) return `https://${vercel}`;

  return "http://localhost:3000";
}

export function statusUrl(publicCode: string, locale?: string | null) {
  const path = getPathname({
    locale: routing.locales.find((l) => l === locale) ?? routing.defaultLocale,
    href: { pathname: "/uzklausa/[code]", params: { code: publicCode } },
  });
  return `${getAppUrl()}${path}`;
}
