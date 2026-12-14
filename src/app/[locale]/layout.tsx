import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Bricolage_Grotesque, Manrope } from "next/font/google";
import { routing, type Locale } from "@/i18n/routing";
import {
  createPageMetadata,
  OG_LOCALES,
  SITE_NAME,
  SITE_URL,
} from "@/lib/seo";
import { Analytics } from "@/components/analytics/analytics";
import { CookieConsent } from "@/components/analytics/cookie-consent";
import "../globals.css";

// "subsets" controls preloading only — the cyrillic @font-face stays in the
// CSS with a unicode-range, so /ru still loads it on demand. Not preloading
// it keeps the critical request window smaller on lt/en pages.
const manrope = Manrope({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

// Bricolage has no cyrillic subset — ru headings fall back to Manrope
const bricolage = Bricolage_Grotesque({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext"],
});

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({ locale, namespace: "meta" });

  const base = createPageMetadata({
    locale: locale as Locale,
    title: t("defaultTitle"),
    description: t("defaultDescription"),
    path: "/",
  });

  return {
    ...base,
    metadataBase: new URL(SITE_URL),
    title: {
      default: t("defaultTitle"),
      template: "%s | Atvažiuoja.lt",
    },
    applicationName: SITE_NAME,
    category: "home services",
    authors: [{ name: SITE_NAME, url: SITE_URL }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    referrer: "origin-when-cross-origin",
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
        { url: "/favicon-48.png", sizes: "48x48", type: "image/png" },
        { url: "/icon.svg", type: "image/svg+xml" },
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      shortcut: "/favicon.ico",
      apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    },
    openGraph: {
      ...base.openGraph,
      locale: OG_LOCALES[locale as Locale],
      type: "website",
    },
    verification: {
      google: process.env.GOOGLE_SITE_VERIFICATION,
    },
  };
}

export const viewport = {
  themeColor: "#17101f",
  colorScheme: "light",
};

export default async function RootLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);

  // Heavy SEO / wizard namespaces stay server-only; /uzklausa reloads full messages.
  const clientOnlyExcluded = new Set([
    "jobFacts",
    "problemPages",
    "servicePages",
  ]);
  const messages = Object.fromEntries(
    Object.entries(await getMessages()).filter(
      ([namespace]) => !clientOnlyExcluded.has(namespace),
    ),
  );

  return (
    <html
      lang={locale}
      className={`${manrope.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="site-app min-h-full flex flex-col font-sans">
        <NextIntlClientProvider messages={messages}>
          {children}
          <CookieConsent />
        </NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}
