import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";

import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const display = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "BodaGo — Boda Boda hailing for Kenya",
    template: "%s · BodaGo",
  },
  description:
    "Request a trusted boda boda in seconds. Transparent KES fares, M-Pesa payments, verified riders and live ride status — no maps needed.",
  applicationName: "BodaGo",
  keywords: ["boda boda", "Kenya", "Nairobi", "ride hailing", "M-Pesa", "motorbike taxi"],
  authors: [{ name: "BodaGo" }],
  openGraph: {
    title: "BodaGo — Boda Boda hailing for Kenya",
    description:
      "Verified riders, upfront KES fares and M-Pesa payments. Book a boda in seconds.",
    type: "website",
    locale: "en_KE",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0d12" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-KE" className={`${inter.variable} ${display.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh bg-background font-sans text-foreground">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
