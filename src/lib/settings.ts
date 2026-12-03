import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { platformSettings, type PlatformSettings } from "@/lib/db/schema";

export const SETTINGS_ID = "default";

export const DEFAULT_SETTINGS: PlatformSettings = {
  id: SETTINGS_ID,
  platformName: "BodaGo",
  logoUrl: null,
  supportPhone: "254741388986",
  supportEmail: "bodagataka@gmail.com",
  supportWhatsapp: "254741388986",
  contactAddress: "Nairobi, Kenya",
  currency: "KES",
  baseFare: "50.00",
  perKmFare: "30.00",
  minimumFare: "80.00",
  commissionType: "PERCENTAGE",
  commissionValue: "1.00",
  maxOutstandingCommission: "200.00",
  cancellationFee: "50.00",
  cancellationWindowMinutes: 2,
  paymentMethods: { mpesa: true, cash: true },
  operatingHours: { open: "05:00", close: "23:00", alwaysOpen: false },
  serviceAreas: [
    "Nairobi CBD",
    "Westlands",
    "Kilimani",
    "Kasarani",
    "Embakasi",
    "Karen",
    "Thika Road",
    "Ngong Road",
  ],
  notifications: { customerSms: true, riderSms: true, emailAlerts: true, push: true },
  updatedAt: new Date(0),
  updatedBy: null,
};

type Cache = { value: PlatformSettings; at: number };
const globalCache = globalThis as unknown as { __bodaSettings?: Cache };
const TTL_MS = 15_000;

/** Reads the singleton settings row, seeding defaults on first access. */
export async function getSettings(options: { fresh?: boolean } = {}): Promise<PlatformSettings> {
  const cached = globalCache.__bodaSettings;
  if (!options.fresh && cached && Date.now() - cached.at < TTL_MS) {
    return cached.value;
  }

  try {
    const [row] = await db
      .select()
      .from(platformSettings)
      .where(eq(platformSettings.id, SETTINGS_ID))
      .limit(1);

    let value = row;
    if (!value) {
      const [inserted] = await db
        .insert(platformSettings)
        .values({
          id: SETTINGS_ID,
          platformName: DEFAULT_SETTINGS.platformName,
          supportPhone: DEFAULT_SETTINGS.supportPhone,
          supportEmail: DEFAULT_SETTINGS.supportEmail,
          supportWhatsapp: DEFAULT_SETTINGS.supportWhatsapp,
          maxOutstandingCommission: DEFAULT_SETTINGS.maxOutstandingCommission,
          contactAddress: DEFAULT_SETTINGS.contactAddress,
          baseFare: DEFAULT_SETTINGS.baseFare,
          perKmFare: DEFAULT_SETTINGS.perKmFare,
          minimumFare: DEFAULT_SETTINGS.minimumFare,
          commissionType: DEFAULT_SETTINGS.commissionType,
          commissionValue: DEFAULT_SETTINGS.commissionValue,
          cancellationFee: DEFAULT_SETTINGS.cancellationFee,
          cancellationWindowMinutes: DEFAULT_SETTINGS.cancellationWindowMinutes,
          paymentMethods: DEFAULT_SETTINGS.paymentMethods,
          operatingHours: DEFAULT_SETTINGS.operatingHours,
          serviceAreas: DEFAULT_SETTINGS.serviceAreas,
          notifications: DEFAULT_SETTINGS.notifications,
        })
        .onConflictDoNothing()
        .returning();
      value = inserted ?? DEFAULT_SETTINGS;
    }

    globalCache.__bodaSettings = { value, at: Date.now() };
    return value;
  } catch (error) {
    console.error("[settings] falling back to defaults", error);
    return DEFAULT_SETTINGS;
  }
}

export function invalidateSettings() {
  globalCache.__bodaSettings = undefined;
}

export function isWithinOperatingHours(
  settings: Pick<PlatformSettings, "operatingHours">,
  now: Date = new Date(),
): boolean {
  const { open, close, alwaysOpen } = settings.operatingHours;
  if (alwaysOpen) return true;
  const nairobi = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  if (open <= close) return nairobi >= open && nairobi <= close;
  // Overnight window, e.g. 20:00 -> 04:00
  return nairobi >= open || nairobi <= close;
}

export function operatingHoursLabel(settings: Pick<PlatformSettings, "operatingHours">): string {
  if (settings.operatingHours.alwaysOpen) return "24 hours, 7 days a week";
  return `${settings.operatingHours.open} – ${settings.operatingHours.close} daily (EAT)`;
}
