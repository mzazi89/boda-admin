import type { Metadata, Viewport } from "next";

import { Toaster } from "@/components/ui/toaster";
import { PORTAL, PORTAL_META } from "@/lib/portal";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { ServiceWorkerRegistrar } from "@/components/pwa/service-worker";
import "./globals.css";
import { fontClassNames } from "./fonts";

const PORTAL_NAME = PORTAL_META[PORTAL].label;

export const metadata: Metadata = {
  title: {
    default: `${PORTAL_NAME} — ${PORTAL_META[PORTAL].title}`,
    template: `%s · ${PORTAL_NAME}`,
  },
  description:
    PORTAL === "customer"
      ? "Riders quote the price, you agree it, then pay cash or M-Pesa in-app. Verified riders, live ride status, no maps needed."
      : PORTAL === "rider"
        ? "Set your own price on every request, keep cash fares and withdraw M-Pesa earnings. 1% commission, capped at KES 200 unpaid."
        : "Owner and staff console: approve riders, monitor bookings, collect 1% commission and pay withdrawals.",
  applicationName: PORTAL_NAME,
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: PORTAL_NAME,
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/icons/icon-192.png"],
  },
  formatDetection: { telephone: true, address: false, email: false },
  keywords: ["boda boda", "Kenya", "Nairobi", "ride hailing", "M-Pesa", "motorbike taxi"],
  authors: [{ name: PORTAL_NAME }],
  openGraph: {
    title: `${PORTAL_NAME} — ${PORTAL_META[PORTAL].title}`,
    description: PORTAL_META[PORTAL].audience,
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
    { media: "(prefers-color-scheme: light)", color: "#0b0d12" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0d12" },
  ],
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-KE" className={fontClassNames} suppressHydrationWarning>
      <head>
        {/* Older iOS versions still require the apple-prefixed capability flag. */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="format-detection" content="telephone=yes" />
      </head>
      <body className="min-h-dvh bg-background font-sans text-foreground">
        {children}
        <InstallPrompt />
        <ServiceWorkerRegistrar />
        <Toaster />
      </body>
    </html>
  );
}
