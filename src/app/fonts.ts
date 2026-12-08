// MZAZI TECH — one typographic system for every surface.
//
// This app used to ship Inter and Plus Jakarta Sans as two hand-dropped woff2
// files. Migrating them to the face the rest of the estate now uses (Roboto,
// see mzazi89/web app/fonts.js) keeps the self-hosting property the comment in
// globals.css was protecting — the files are served from our own origin — while
// next/font adds what the hand-dropped files never had: subsetting to latin,
// preloading, and a metric-matched fallback so the swap costs no layout shift.

import { Roboto, Roboto_Mono } from "next/font/google";

export const appFont = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700", "900"],
  style: ["normal"],
  display: "swap",
  variable: "--font-app",
  preload: true,
  fallback: ["system-ui", "-apple-system", "Segoe UI", "Arial", "sans-serif"],
});

// Fares, distances and M-Pesa amounts line up in columns throughout the
// booking flow; proportional digits make those columns ragged.
export const monoFont = Roboto_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
  variable: "--font-mono-app",
  preload: false,
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

export const fontClassNames = `${appFont.variable} ${monoFont.variable}`;
