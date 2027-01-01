import { and, eq, isNull, or } from 'drizzle-orm';
import { appointments } from '@shared/schema';
import { getDefaultShopId } from './defaultShop';

export async function appointmentScope(tenantId: string, shopId?: string | null) {
  const tenant = eq(appointments.tenantId, tenantId);
  if (!shopId) return tenant;
  // Appointments without an assigned shop belong to the default shop.
  const shop = eq(appointments.shopId, shopId);
  return and(tenant, await getDefaultShopId(tenantId) === shopId
    ? or(shop, isNull(appointments.shopId))
    : shop)!;
}
