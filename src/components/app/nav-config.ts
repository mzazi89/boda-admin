import {
  BadgeCheck,
  Banknote,
  Bike,
  ClipboardList,
  CreditCard,
  FileCheck2,
  Gauge,
  Headphones,
  History,
  LayoutDashboard,
  LifeBuoy,
  PlusCircle,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  Wallet,
  ArrowLeftRight,
} from "lucide-react";

export const customerNav = [
  { href: "/app", label: "Home", icon: LayoutDashboard, mobile: true },
  { href: "/app/book", label: "Book a ride", icon: PlusCircle, mobile: true },
  { href: "/app/rides", label: "My rides", icon: History, mobile: true },
  { href: "/app/payments", label: "Payments", icon: CreditCard, mobile: true },
  { href: "/app/support", label: "Support", icon: Headphones, mobile: false },
  { href: "/app/profile", label: "Profile", icon: UserRound, mobile: true },
];

export const riderNav = [
  { href: "/rider", label: "Dashboard", icon: Gauge, mobile: true },
  { href: "/rider/requests", label: "Requests", icon: Bike, mobile: true },
  { href: "/rider/rides", label: "My trips", icon: ClipboardList, mobile: true },
  { href: "/rider/earnings", label: "Earnings", icon: Wallet, mobile: true },
  { href: "/rider/withdrawals", label: "Withdrawals", icon: Banknote, mobile: false },
  { href: "/rider/documents", label: "Documents", icon: FileCheck2, mobile: false },
  { href: "/rider/profile", label: "Profile", icon: UserRound, mobile: true },
];

export const adminNav: Array<{
  group: string;
  items: Array<{ href: string; label: string; icon: typeof Gauge; permission?: string }>;
}> = [
  {
    group: "Operations",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard, permission: "dashboard.view" },
      { href: "/admin/bookings", label: "Bookings", icon: ClipboardList, permission: "bookings.view" },
      { href: "/admin/riders", label: "Riders", icon: Bike, permission: "riders.view" },
      { href: "/admin/customers", label: "Customers", icon: Users, permission: "customers.view" },
      { href: "/admin/complaints", label: "Complaints", icon: LifeBuoy, permission: "complaints.view" },
    ],
  },
  {
    group: "Finance",
    items: [
      { href: "/admin/finance", label: "Financials", icon: Wallet, permission: "finance.view" },
      { href: "/admin/withdrawals", label: "Withdrawals", icon: Banknote, permission: "riders.withdrawals" },
      { href: "/admin/transactions", label: "Ledger", icon: ArrowLeftRight, permission: "finance.view" },
    ],
  },
  {
    group: "Administration",
    items: [
      { href: "/admin/staff", label: "Staff & roles", icon: ShieldCheck, permission: "staff.manage" },
      { href: "/admin/audit", label: "Audit trail", icon: BadgeCheck, permission: "audit.view" },
      { href: "/admin/settings", label: "Settings", icon: Settings, permission: "settings.view" },
    ],
  },
];
