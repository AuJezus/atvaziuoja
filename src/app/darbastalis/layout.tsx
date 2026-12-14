import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Manrope } from "next/font/google";
import "../globals.css";
import "./pro.css";

const manrope = Manrope({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: {
    default: "Darbastalis | Atvažiuoja.lt",
    template: "%s | Darbastalis · Atvažiuoja.lt",
  },
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = {
  themeColor: "#17101f",
  colorScheme: "dark",
};

export default function ProRootLayout({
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
