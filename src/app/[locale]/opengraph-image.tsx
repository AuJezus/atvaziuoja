import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { Locale } from "@/i18n/routing";

export const alt =
  "Atvažiuoja.lt – patikimi namų ir sodo meistrai Vilniuje";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const headlines: Record<Locale, { title: string; tagline: string }> = {
  lt: {
    title: "Kai reikia meistro – atvažiuoja.",
    tagline: "Patikimi namų ir sodo specialistai Vilniuje",
  },
  en: {
    title: "Need a professional? On the way.",
    tagline: "Trusted home and garden specialists in Vilnius",
  },
  ru: {
    title: "Нужен мастер? Уже едет.",
    tagline: "Надёжные специалисты по дому и саду в Вильнюсе",
  },
};

type Props = {
  params: Promise<{ locale: string }>;
};

async function loadLogoMarkDataUrl() {
  // Raster mark avoids Satori stretching SVG data-URIs in flex rows.
  const png = await readFile(
    join(process.cwd(), "public/brand/atvaziuoja-mark-168.png"),
  );
  return `data:image/png;base64,${png.toString("base64")}`;
}

export default async function OpenGraphImage({ params }: Props) {
  const { locale } = await params;
  const copy = headlines[locale as Locale] ?? headlines.lt;
  const logoMarkSrc = await loadLogoMarkDataUrl();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          background:
            "linear-gradient(135deg, #f8f5fc 0%, #eee6f6 55%, #e4d5f3 100%)",
          color: "#241536",
          fontFamily: "Arial, sans-serif",
          padding: "74px 82px",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 430,
            height: 430,
            borderRadius: 999,
            background: "rgba(212, 168, 255, 0.24)",
            right: -80,
            top: -120,
          }}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            {/* Fixed box keeps Satori from stretching the mark in a flex row */}
            <div
              style={{
                display: "flex",
                width: 84,
                height: 84,
                flexShrink: 0,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse requires <img> */}
              <img src={logoMarkSrc} width={84} height={84} alt="" />
            </div>
            <div style={{ display: "flex", alignItems: "baseline" }}>
              <span style={{ fontSize: 42, fontWeight: 800, letterSpacing: -1 }}>
                ATVAŽIUOJA
              </span>
              <span style={{ fontSize: 42, fontWeight: 800, color: "#6b4a9e" }}>
                .lt
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              maxWidth: 900,
              gap: 22,
            }}
          >
            <div
              style={{
                fontSize: 76,
                lineHeight: 1.03,
                fontWeight: 800,
                letterSpacing: -3,
              }}
            >
              {copy.title}
            </div>
            <div style={{ fontSize: 29, color: "#6b5f7a" }}>
              {copy.tagline}
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
