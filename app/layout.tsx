import type { Metadata } from "next";
// ── FONTS ─────────────────────────────────────────────────────────────────
// Solenne runs on Sora — a geometric, techy sans for the UI — paired with JetBrains
// Mono for every number, metric and call transcript. Distinctive and
// engineered-feeling, not the generic Inter/Roboto look. Keep the CSS variable
// names (--font-sans-app / --font-display-app / --font-mono-app) so globals.css
// picks them up.
//
// The files are self-hosted in app/fonts/ (SIL Open Font License, see the
// *-OFL.txt next to them) so the build never downloads from Google Fonts.
// Each is the upstream variable font (wght 100–800) from github.com/google/fonts,
// subset to Google's "latin" + "latin-ext" ranges in one woff2 — next/font/local
// can't give separate files their own unicode-range. Neither family has a ₺
// glyph; it falls back to the system font, as it did with next/font/google.
import localFont from "next/font/local";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { LanguageProvider } from "@/components/i18n/language-provider";
import appConfig from "@/app.config";
import { DEFAULT_LANG } from "@/lib/i18n/config";

const sora = localFont({
  src: "./fonts/Sora-latin-ext.woff2",
  variable: "--font-sans-app",
  display: "swap",
  weight: "400 800",
});

// Sora doubles as the display family — heavier weight, tighter tracking.
const soraDisplay = localFont({
  src: "./fonts/Sora-latin-ext.woff2",
  variable: "--font-display-app",
  display: "swap",
  weight: "600 800",
});

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-latin-ext.woff2",
  variable: "--font-mono-app",
  display: "swap",
  weight: "400 700",
  // The automatic fallback is sized to Arial, which doesn't fit a monospace face.
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: `${appConfig.name} — ${appConfig.tagline[DEFAULT_LANG]}`,
  description: appConfig.description[DEFAULT_LANG],
  applicationName: appConfig.name,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang={DEFAULT_LANG}
      suppressHydrationWarning
      className={`dark ${sora.variable} ${soraDisplay.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full bg-background text-foreground antialiased font-sans">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
          <LanguageProvider>{children}</LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
