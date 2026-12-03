import type { MetadataRoute } from "next";

import { PORTAL } from "@/lib/portal";

const COPY = {
  customer: {
    name: "BodaGo — Boda Boda Hailing",
    short: "BodaGo",
    description:
      "Book a verified boda boda in Kenya. Riders quote the price, you agree it, pay cash or M-Pesa in-app.",
    start: "/?source=pwa",
  },
  rider: {
    name: "BodaGo Rider",
    short: "BodaGo Rider",
    description: "Set your own price, accept rides and track cash and M-Pesa earnings.",
    start: "/rider?source=pwa",
  },
  admin: {
    name: "BodaGo Admin",
    short: "BodaGo Admin",
    description: "Owner and staff console for riders, bookings, commission and payouts.",
    start: "/admin?source=pwa",
  },
} as const;

export default function manifest(): MetadataRoute.Manifest {
  const copy = COPY[PORTAL];
  return {
    id: "/",
    name: copy.name,
    short_name: copy.short,
    description: copy.description,
    start_url: copy.start,
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#0b0d12",
    lang: "en-KE",
    dir: "ltr",
    categories: ["travel", "transport"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts:
      PORTAL === "customer"
        ? [
            { name: "Book a ride", short_name: "Book", url: "/book", description: "Request a boda without signing up" },
            { name: "My rides", short_name: "Rides", url: "/app/rides", description: "Your ride history" },
          ]
        : PORTAL === "rider"
          ? [
              { name: "Requests", short_name: "Requests", url: "/rider/requests", description: "Open ride requests" },
              { name: "Earnings", short_name: "Earnings", url: "/rider/earnings", description: "Wallet and commission" },
            ]
          : [
              { name: "Overview", short_name: "Overview", url: "/admin", description: "Live operations" },
              { name: "Finance", short_name: "Finance", url: "/admin/finance", description: "Commission and payouts" },
            ],
  };
}
