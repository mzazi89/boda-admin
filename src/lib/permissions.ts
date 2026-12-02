export type AppRole = "SUPER_ADMIN" | "ADMIN" | "SUPPORT" | "FINANCE" | "RIDER" | "CUSTOMER";

export const PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard.view",

  RIDERS_VIEW: "riders.view",
  RIDERS_MANAGE: "riders.manage",
  RIDERS_APPROVE: "riders.approve",
  RIDERS_DOCUMENTS: "riders.documents",
  RIDERS_WITHDRAWALS: "riders.withdrawals",

  CUSTOMERS_VIEW: "customers.view",
  CUSTOMERS_MANAGE: "customers.manage",

  BOOKINGS_VIEW: "bookings.view",
  BOOKINGS_MANAGE: "bookings.manage",
  BOOKINGS_ASSIGN: "bookings.assign",
  BOOKINGS_CANCEL: "bookings.cancel",

  FINANCE_VIEW: "finance.view",
  FINANCE_MANAGE: "finance.manage",
  WITHDRAWALS_APPROVE: "withdrawals.approve",

  COMPLAINTS_VIEW: "complaints.view",
  COMPLAINTS_MANAGE: "complaints.manage",

  STAFF_MANAGE: "staff.manage",
  SETTINGS_VIEW: "settings.view",
  SETTINGS_MANAGE: "settings.manage",
  AUDIT_VIEW: "audit.view",

  RIDER_SELF: "rider.self",
  CUSTOMER_SELF: "customer.self",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);

export const ROLE_PERMISSIONS: Record<AppRole, Permission[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS,
  ADMIN: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.RIDERS_VIEW,
    PERMISSIONS.RIDERS_MANAGE,
    PERMISSIONS.RIDERS_APPROVE,
    PERMISSIONS.RIDERS_DOCUMENTS,
    PERMISSIONS.RIDERS_WITHDRAWALS,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.CUSTOMERS_MANAGE,
    PERMISSIONS.BOOKINGS_VIEW,
    PERMISSIONS.BOOKINGS_MANAGE,
    PERMISSIONS.BOOKINGS_ASSIGN,
    PERMISSIONS.BOOKINGS_CANCEL,
    PERMISSIONS.FINANCE_VIEW,
    PERMISSIONS.FINANCE_MANAGE,
    PERMISSIONS.WITHDRAWALS_APPROVE,
    PERMISSIONS.COMPLAINTS_VIEW,
    PERMISSIONS.COMPLAINTS_MANAGE,
    PERMISSIONS.SETTINGS_VIEW,
    PERMISSIONS.AUDIT_VIEW,
  ],
  SUPPORT: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.RIDERS_VIEW,
    PERMISSIONS.RIDERS_DOCUMENTS,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.CUSTOMERS_MANAGE,
    PERMISSIONS.BOOKINGS_VIEW,
    PERMISSIONS.BOOKINGS_ASSIGN,
    PERMISSIONS.BOOKINGS_CANCEL,
    PERMISSIONS.COMPLAINTS_VIEW,
    PERMISSIONS.COMPLAINTS_MANAGE,
  ],
  FINANCE: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.RIDERS_VIEW,
    PERMISSIONS.RIDERS_WITHDRAWALS,
    PERMISSIONS.BOOKINGS_VIEW,
    PERMISSIONS.FINANCE_VIEW,
    PERMISSIONS.FINANCE_MANAGE,
    PERMISSIONS.WITHDRAWALS_APPROVE,
    PERMISSIONS.CUSTOMERS_VIEW,
  ],
  RIDER: [PERMISSIONS.RIDER_SELF],
  CUSTOMER: [PERMISSIONS.CUSTOMER_SELF],
};

export const ROLE_LABEL: Record<AppRole, string> = {
  SUPER_ADMIN: "Owner",
  ADMIN: "Administrator",
  SUPPORT: "Support Agent",
  FINANCE: "Finance Officer",
  RIDER: "Rider",
  CUSTOMER: "Customer",
};

export const STAFF_ROLES: AppRole[] = ["ADMIN", "SUPPORT", "FINANCE"];

export const PERMISSION_GROUPS: Array<{ label: string; permissions: Permission[] }> = [
  {
    label: "Dashboard",
    permissions: [PERMISSIONS.DASHBOARD_VIEW],
  },
  {
    label: "Riders",
    permissions: [
      PERMISSIONS.RIDERS_VIEW,
      PERMISSIONS.RIDERS_MANAGE,
      PERMISSIONS.RIDERS_APPROVE,
      PERMISSIONS.RIDERS_DOCUMENTS,
      PERMISSIONS.RIDERS_WITHDRAWALS,
    ],
  },
  {
    label: "Customers",
    permissions: [PERMISSIONS.CUSTOMERS_VIEW, PERMISSIONS.CUSTOMERS_MANAGE],
  },
  {
    label: "Bookings",
    permissions: [
      PERMISSIONS.BOOKINGS_VIEW,
      PERMISSIONS.BOOKINGS_MANAGE,
      PERMISSIONS.BOOKINGS_ASSIGN,
      PERMISSIONS.BOOKINGS_CANCEL,
    ],
  },
  {
    label: "Finance",
    permissions: [
      PERMISSIONS.FINANCE_VIEW,
      PERMISSIONS.FINANCE_MANAGE,
      PERMISSIONS.WITHDRAWALS_APPROVE,
    ],
  },
  {
    label: "Complaints",
    permissions: [PERMISSIONS.COMPLAINTS_VIEW, PERMISSIONS.COMPLAINTS_MANAGE],
  },
  {
    label: "Platform",
    permissions: [
      PERMISSIONS.SETTINGS_VIEW,
      PERMISSIONS.SETTINGS_MANAGE,
      PERMISSIONS.STAFF_MANAGE,
      PERMISSIONS.AUDIT_VIEW,
    ],
  },
];

export function permissionsFor(role: AppRole, overrides?: string[] | null): Permission[] {
  const base = ROLE_PERMISSIONS[role] ?? [];
  if (role === "SUPER_ADMIN") return ALL_PERMISSIONS;
  if (overrides && overrides.length > 0) {
    // Staff overrides are additive but can never escape the staff permission surface.
    const staffSurface = new Set<Permission>([
      ...ROLE_PERMISSIONS.ADMIN,
      ...ROLE_PERMISSIONS.SUPPORT,
      ...ROLE_PERMISSIONS.FINANCE,
    ]);
    const merged = new Set<Permission>([...base, ...(overrides as Permission[])]);
    return [...merged].filter((p) => staffSurface.has(p));
  }
  return base;
}

export function can(permissions: Permission[] | undefined, permission: Permission): boolean {
  if (!permissions) return false;
  return permissions.includes(permission);
}

export function canAny(permissions: Permission[] | undefined, required: Permission[]): boolean {
  if (!permissions) return false;
  return required.some((p) => permissions.includes(p));
}

export function isAdminRole(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "ADMIN" || role === "SUPPORT" || role === "FINANCE";
}

export function isStaffRole(role: string): boolean {
  return role === "SUPPORT" || role === "FINANCE" || role === "ADMIN";
}

export const STAFF_STATUS_BADGE: Record<string, string> = {
  ACTIVE: "bg-volt-100 text-volt-800 ring-volt-200",
  SUSPENDED: "bg-red-100 text-red-700 ring-red-200",
  PENDING: "bg-amber-100 text-amber-800 ring-amber-200",
  DEACTIVATED: "bg-ink-100 text-ink-600 ring-ink-200",
};
