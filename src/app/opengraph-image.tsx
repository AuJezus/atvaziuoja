import { ImageResponse } from "next/og";

export const alt =
  "Atvažiuoja.lt – patikimi namų ir sodo meistrai Vilniuje";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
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
            <div
              style={{
                width: 84,
                height: 84,
                borderRadius: 22,
                background: "linear-gradient(135deg, #6b4a9e, #3d2663)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  width: 27,
                  height: 36,
                  background: "#faf8fc",
                  left: 22,
                  top: 30,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  width: 38,
                  height: 38,
                  background: "#faf8fc",
                  transform: "rotate(45deg)",
                  left: 20,
                  top: 17,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  width: 18,
                  height: 36,
                  background: "#c9a0ff",
                  right: 17,
                  top: 30,
                }}
              />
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
              Kai reikia meistro – atvažiuoja.
            </div>
            <div style={{ fontSize: 29, color: "#6b5f7a" }}>
              Patikimi namų ir sodo specialistai Vilniuje
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
