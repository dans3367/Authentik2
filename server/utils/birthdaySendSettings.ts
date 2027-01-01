import { and, eq, sql } from "drizzle-orm";
import { colorPairsFor, type AgeCardColor } from "@shared/ageCards";
import { prepareBirthdayTheme } from "./birthdayCardEmail";
import { promotionStatus } from "@shared/promotionStatus";
import { birthdaySettings, contactCustomFields, contactCustomFieldValues, type Promotion } from "@shared/schema";
import { db } from "../db";
import { storage } from "../storage";

// Use only the contact's explicit Gender field. Missing, conflicting or
// unrecognized values leave the existing cover unchanged.
async function contactColor(tenantId: string, contactId: string, senior: boolean): Promise<AgeCardColor | undefined> {
  const fields = contactCustomFields, values = contactCustomFieldValues;
  const matches = await db.select({ value: values.value }).from(values)
    .innerJoin(fields, eq(fields.id, values.fieldId))
    .where(and(eq(values.tenantId, tenantId), eq(fields.tenantId, tenantId), eq(values.contactId, contactId),
      sql`(lower(trim(${fields.name})) = 'gender' or lower(trim(${fields.label})) = 'gender')`));
  const colors = new Set(matches.map(({ value }) => {
    switch (value?.trim().toLowerCase()) {
      case "male": case "m": return senior ? "men" : "boys";
      case "female": case "f": return senior ? "women" : "girls";
      case "man": case "men": return senior ? "men" : undefined;
      case "woman": case "women": return senior ? "women" : undefined;
      case "boy": case "boys": return senior ? undefined : "boys";
      case "girl": case "girls": return senior ? undefined : "girls";
    }
  }));
  return colors.size === 1 ? [...colors][0] : undefined;
}

// Cache within a single send. Two recipients may need different artwork even
// though both use the same saved template, message and placement.
export function birthdayThemesFor(tenantId: string, saved: unknown) {
  const cache = new Map<string, ReturnType<typeof prepareBirthdayTheme>>();
  return async (template: string, contactId?: string, preview?: AgeCardColor) => {
    let color: AgeCardColor | undefined;
    const pairs = colorPairsFor(template);
    if (pairs) {
      if (preview && pairs[0].versions.some(version => version.color === preview)) color = preview;
      else if (contactId) color = await contactColor(tenantId, contactId, template === "age-seniors");
    }
    const key = color ? `${template}:${color}` : template;
    let theme = cache.get(key);
    if (!theme) cache.set(key, theme = prepareBirthdayTheme(tenantId, template, saved, color));
    return theme;
  };
}

export async function eligibleBirthdayOffer(tenantId: string, offer?: Promotion | null) {
  if (!offer || offer.tenantId !== tenantId || promotionStatus(offer) !== "active" || await storage.isLightTenant(tenantId)) {
    return null;
  }
  return offer;
}

// The library can change after a card is saved. Keep the association in
// settings, but send the greeting alone when the offer is no longer usable.
export async function birthdaySendSettings(tenantId: string) {
  const settings = await db.query.birthdaySettings.findFirst({
    where: eq(birthdaySettings.tenantId, tenantId),
    with: { promotion: true },
  });
  if (settings) settings.promotion = await eligibleBirthdayOffer(tenantId, settings.promotion);
  return settings;
}

// An omitted choice uses the saved offer. An explicit null previews its removal.
export async function birthdayTestOffer(tenantId: string, choice: unknown, saved?: Promotion | null) {
  if (choice === undefined || choice === saved?.id) return saved;
  if (typeof choice !== "string" || !choice) return null;
  return eligibleBirthdayOffer(tenantId, await storage.getPromotion(choice, tenantId));
}
