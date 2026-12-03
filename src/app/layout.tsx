import type { Metadata, Viewport } from "next";

import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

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
    <html lang="en-KE" suppressHydrationWarning>
      <body className="min-h-dvh bg-background font-sans text-foreground">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
