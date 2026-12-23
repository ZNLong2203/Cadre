import { ImageResponse } from "next/og";

export const alt = "Cadre — Free, Private Open-Source Browser Image Studio";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const TOOLS = ["Transform", "Compress", "Remove BG", "Enhance", "Extras"];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#09090b",
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.12) 1.5px, transparent 1.5px)",
          backgroundSize: "28px 28px",
          padding: "64px 72px",
          color: "#fafafa",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        {/* Top Row: Logo + Wordmark + Privacy pill */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <svg width="56" height="56" viewBox="0 0 40 40" fill="none">
              <rect width="40" height="40" rx="10" fill="#fafafa" />
              <path
                d="M10 17V11.5C10 10.67 10.67 10 11.5 10H17"
                stroke="#09090b"
                strokeWidth="2.5"
                strokeLinecap="square"
              />
              <path
                d="M30 23V28.5C30 29.33 29.33 30 28.5 30H23"
                stroke="#09090b"
                strokeWidth="2.5"
                strokeLinecap="square"
              />
              <path
                d="M23 10H28.5C29.33 10 30 10.67 30 11.5V17"
                stroke="#71717a"
                strokeWidth="2"
                strokeLinecap="square"
              />
              <path
                d="M17 30H11.5C10.67 30 10 29.33 10 28.5V23"
                stroke="#71717a"
                strokeWidth="2"
                strokeLinecap="square"
              />
              <rect
                x="15.5"
                y="15.5"
                width="9"
                height="9"
                rx="1.5"
                stroke="#09090b"
                strokeWidth="2"
              />
              <circle cx="29" cy="11" r="2.8" fill="#f97316" />
            </svg>
            <span
              style={{
                fontSize: "40px",
                fontWeight: 700,
                letterSpacing: "-0.03em",
              }}
            >
              Cadre
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              borderRadius: "9999px",
              border: "1px solid rgba(255,255,255,0.16)",
              backgroundColor: "rgba(24,24,27,0.9)",
              padding: "10px 20px",
              fontSize: "19px",
              color: "#d4d4d8",
            }}
          >
            <span
              style={{
                width: "10px",
                height: "10px",
                borderRadius: "9999px",
                backgroundColor: "#f97316",
              }}
            />
            Open Source · MIT License
          </div>
        </div>

        {/* Center Headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-0.035em",
              maxWidth: "980px",
            }}
          >
            Private image editing, right in your browser.
          </div>
          <div
            style={{
              fontSize: "27px",
              lineHeight: 1.35,
              color: "#a1a1aa",
              maxWidth: "920px",
            }}
          >
            Resize, crop, batch compress to WebP/AVIF, AI remove background,
            upscale, watermark, strip EXIF &amp; frame mockups — zero uploads.
          </div>
        </div>

        {/* Bottom Row: Tool pills + URL */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", gap: "12px" }}>
            {TOOLS.map((tool) => (
              <div
                key={tool}
                style={{
                  borderRadius: "10px",
                  border: "1px solid rgba(255,255,255,0.15)",
                  backgroundColor: "#18181b",
                  padding: "10px 18px",
                  fontSize: "19px",
                  fontWeight: 600,
                  color: "#e4e4e7",
                }}
              >
                {tool}
              </div>
            ))}
          </div>

          <div
            style={{
              fontSize: "21px",
              fontWeight: 600,
              color: "#f97316",
              letterSpacing: "-0.01em",
            }}
          >
            cadre-image.vercel.app
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
