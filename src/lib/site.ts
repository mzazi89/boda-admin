export const SITE = {
  name: "BodaGo",
  tagline: "Kenya's boda boda hailing platform",
  description:
    "Book a verified boda boda in seconds. Upfront KES fares, M-Pesa or cash, live ride status and no map guessing — just type where you are and where you are going.",
  supportPhone: "+254 741 388 986",
  supportEmail: "bodagataka@gmail.com",
  city: "Nairobi",
  country: "Kenya",
  timezone: "Africa/Nairobi",
  currency: "KES",
} as const;

export const DEMO_ACCOUNTS = [
  { label: "Owner", phone: "0700111222", password: "Owner@2025", role: "SUPER_ADMIN" },
  { label: "Admin", phone: "0700111333", password: "Admin@2025", role: "ADMIN" },
  { label: "Support", phone: "0700111444", password: "Support@2025", role: "SUPPORT" },
  { label: "Finance", phone: "0700111555", password: "Finance@2025", role: "FINANCE" },
  { label: "Rider", phone: "0712000101", password: "Rider@2025", role: "RIDER" },
  { label: "Customer", phone: "0722000101", password: "Customer@2025", role: "CUSTOMER" },
] as const;

export const NAV_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#for-riders", label: "For riders" },
  { href: "/#pricing", label: "Fares" },
  { href: "/#safety", label: "Safety" },
] as const;
