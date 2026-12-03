import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "BodaGo — Boda Boda Hailing",
    short_name: "BodaGo",
    description:
      "Book a verified boda boda in Kenya. Riders quote the price, you agree it, pay cash or M-Pesa in-app.",
    start_url: "/?source=pwa",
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
    shortcuts: [
      { name: "Book a ride", short_name: "Book", url: "/book", description: "Request a boda without signing up" },
      { name: "My rides", short_name: "Rides", url: "/app/rides", description: "Your ride history" },
      { name: "Rider dashboard", short_name: "Rider", url: "/rider", description: "Manage requests and earnings" },
    ],
  };
}
