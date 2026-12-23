import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { LocaleProvider } from "@/components/providers/locale-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Cadre — Open-Source Browser Image Studio",
  description:
    "Resize, crop, rotate, batch-compress, remove backgrounds, enhance, upscale, watermark, frame mockups, and strip EXIF metadata directly in your browser. Zero uploads, open-source.",
  openGraph: {
    title: "Cadre — Open-Source Browser Image Studio",
    description:
      "Fast, private, 100% client-side image editing right in your browser. Zero uploads, no API keys.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-zinc-50 font-sans text-zinc-900 antialiased selection:bg-indigo-500/20 selection:text-indigo-900 dark:bg-zinc-950 dark:text-zinc-100 dark:selection:bg-indigo-400/25 dark:selection:text-indigo-100">
        <ThemeProvider>
          <LocaleProvider>{children}</LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
