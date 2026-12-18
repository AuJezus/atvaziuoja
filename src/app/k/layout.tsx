import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Manrope } from "next/font/google";
import "../globals.css";
import "../paskyra/pro.css";

const manrope = Manrope({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext"],
});

/** A fixer we invited by text joining with one tap; reachable by their own link only. */
export const metadata: Metadata = {
  title: "Kvietimas meistrui | Atvažiuoja.lt",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  themeColor: "#17101f",
  colorScheme: "dark",
};

export default function JoinLayout({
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
