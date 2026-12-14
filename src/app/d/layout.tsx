import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Manrope } from "next/font/google";
import "../globals.css";
import "../darbastalis/pro.css";

const manrope = Manrope({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext"],
});

/** Customer view of a quote, invoice or receipt; reachable by link only. */
export const metadata: Metadata = {
  title: "Dokumentas | Atvažiuoja.lt",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  themeColor: "#17101f",
  colorScheme: "dark",
};

export default function PublicDocumentLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="lt"
      className={`${manrope.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="pro-app min-h-full font-sans">{children}</body>
    </html>
  );
}
