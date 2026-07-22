import type { Metadata } from "next";

export const SITE_NAME = "Atvažiuoja.lt";
export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL ?? "https://atvaziuoja.lt"
).replace(/\/$/, "");

export const DEFAULT_DESCRIPTION =
  "Raskite patikimą santechniką, elektriką, baldininką ar kitą namų meistrą Vilniuje. Pateikite užklausą internetu – pranešime, kas ir kada atvyks.";

type PageMetadata = {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
};

export function createPageMetadata({
  title,
  description,
  path,
  noIndex = false,
}: PageMetadata): Metadata {
  const canonicalPath = path.startsWith("/") ? path : `/${path}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
      languages: {
        "lt-LT": canonicalPath,
      },
    },
    openGraph: {
      title,
      description,
      url: canonicalPath,
      siteName: SITE_NAME,
      locale: "lt_LT",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
          nocache: true,
          googleBot: {
            index: false,
            follow: false,
            noimageindex: true,
          },
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
  };
}

export function absoluteUrl(path = "/") {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
