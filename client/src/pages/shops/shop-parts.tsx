import {
  BedDouble,
  Building2,
  Coffee,
  Croissant,
  Dumbbell,
  Landmark,
  Scissors,
  Stethoscope,
  Store,
  Utensils,
  Warehouse,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { ShopWithManager } from "@shared/schema";

// Shared by the shop list and the shop details page.

export const shopStatuses = ["active", "inactive", "maintenance", "locked"] as const;
export type ShopStatusValue = (typeof shopStatuses)[number];

const categoryIcons: Record<string, LucideIcon> = {
  restaurant: Utensils,
  cafe: Coffee,
  bakery: Croissant,
  salon: Scissors,
  gym: Dumbbell,
  clinic: Stethoscope,
  hotel: BedDouble,
  bank: Landmark,
  service: Wrench,
  warehouse: Warehouse,
  office: Building2,
};

export function shopStatus(shop: ShopWithManager): ShopStatusValue {
  // Over the plan's shop limit after a downgrade; unlocks again on upgrade
  if (shop.suspendedByDowngrade) return "locked";
  return shop.status === "inactive" || shop.status === "maintenance" ? shop.status : "active";
}

export function managerName({ manager }: ShopWithManager) {
  if (!manager) return null;
  return [manager.firstName, manager.lastName].filter(Boolean).join(" ") || manager.email;
}

export function ShopLogo({ shop, size = 44 }: { shop: ShopWithManager; size?: number }) {
  const Icon = categoryIcons[shop.category ?? ""] ?? Store;
  return (
    <Avatar style={{ width: size, height: size }}>
      <AvatarImage src={shop.logoUrl ?? undefined} alt="" />
      <AvatarFallback className="ms-logo">
        <Icon size={size * 0.42} aria-hidden />
      </AvatarFallback>
    </Avatar>
  );
}

export function ShopStatus({ shop }: { shop: ShopWithManager }) {
  const { t } = useTranslation();
  const status = shopStatus(shop);
  return (
    <span className="ms-status" data-status={status}>
      {t(`shops.status.${status}`)}
    </span>
  );
}

export function ShopCategory({ shop }: { shop: ShopWithManager }) {
  const { t } = useTranslation();
  return (
    <>
      {shop.category
        ? t(`shops.categories.${shop.category}`, { defaultValue: shop.category })
        : t("shops.uncategorized")}
    </>
  );
}
