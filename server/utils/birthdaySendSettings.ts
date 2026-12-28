import { eq } from "drizzle-orm";
import { promotionStatus } from "@shared/promotionStatus";
import { birthdaySettings } from "@shared/schema";
import { db } from "../db";
import { storage } from "../storage";

// The library can change after a card is saved. Keep the association in
// settings, but send the greeting alone when the offer is no longer usable.
export async function birthdaySendSettings(tenantId: string) {
  const settings = await db.query.birthdaySettings.findFirst({
    where: eq(birthdaySettings.tenantId, tenantId),
    with: { promotion: true },
  });
  const offer = settings?.promotion;
  if (offer && (offer.tenantId !== tenantId || promotionStatus(offer) !== "active" || await storage.isLightTenant(tenantId))) {
    settings.promotion = null;
  }
  return settings;
}
