import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Bricolage_Grotesque, Manrope } from "next/font/google";
import { routing, type Locale } from "@/i18n/routing";
import {
  createPageMetadata,
  OG_LOCALES,
  SITE_NAME,
  SITE_URL,
} from "@/lib/seo";
import { ThemeProvider } from "@/components/theme/theme-provider";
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
    keywords: [
      "meistrai Vilniuje",
      "namų meistras",
      "santechnikas Vilniuje",
      "elektrikas Vilniuje",
      "baldininkas Vilniuje",
      "dažytojas Vilniuje",
      "namų remontas",
      "sodo darbai Vilniuje",
    ],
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
      icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
      shortcut: "/icon.svg",
      apple: "/icon.svg",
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f4fb" },
    { media: "(prefers-color-scheme: dark)", color: "#120e18" },
  ],
  colorScheme: "light dark",
};

export default async function RootLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);

  return (
    <html
      lang={locale}
      className={`${manrope.variable} ${bricolage.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans">
        <ThemeProvider>
          <NextIntlClientProvider>{children}</NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
