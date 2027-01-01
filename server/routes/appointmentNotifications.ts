import { Router } from 'express';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  appointments, dashboardNotifications as events, dashboardNotificationReads as reads, emailContacts,
} from '@shared/schema';
import { db } from '../db';
import { requirePermission } from '../middleware/auth-middleware';
import type { ShopFilteredRequest } from '../middleware/shop-filter';
import { appointmentScope } from '../utils/appointmentScope';

export const appointmentNotifications = Router();
appointmentNotifications.use(requirePermission('appointments.view'));

const limit = 50;
const readSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(limit) });

async function visibleBookings(req: ShopFilteredRequest) {
  const { tenantId } = req.user!;
  return and(
    eq(events.tenantId, tenantId),
    eq(events.kind, 'public_booking'),
    await appointmentScope(tenantId, req.shopId),
  );
}

appointmentNotifications.get('/', async (req: ShopFilteredRequest, res) => {
  try {
    const notifications = await db.select({
      id: events.id,
      kind: events.kind,
      createdAt: events.createdAt,
      unread: isNull(reads.notificationId),
      appointmentId: appointments.id,
      appointmentDate: appointments.appointmentDate,
      status: appointments.status,
      customerName: sql<string>`trim(concat_ws(' ', ${emailContacts.firstName}, ${emailContacts.lastName}))`,
    }).from(events)
      .innerJoin(appointments, eq(events.appointmentId, appointments.id))
      .leftJoin(emailContacts, and(eq(appointments.customerId, emailContacts.id), eq(appointments.tenantId, emailContacts.tenantId)))
      .leftJoin(reads, and(eq(reads.notificationId, events.id), eq(reads.userId, req.user!.id)))
      .where(await visibleBookings(req))
      .orderBy(desc(events.createdAt), desc(events.id))
      .limit(limit);

    res.set('Cache-Control', 'private, no-store').json({ notifications });
  } catch (error) {
    console.error('Failed to load booking notifications:', error);
    res.status(500).json({ message: 'Could not load notifications' });
  }
});

appointmentNotifications.patch('/read', async (req: ShopFilteredRequest, res) => {
  const parsed = readSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid notification IDs' });
  try {
    // Only acknowledge events the client saw. A concurrent booking stays unread.
    const visible = db.select({
      notificationId: events.id,
      userId: sql<string>`${req.user!.id}::text`.as('user_id'),
      readAt: sql<Date>`now()`.as('read_at'),
    }).from(events)
      .innerJoin(appointments, eq(events.appointmentId, appointments.id))
      .where(and(await visibleBookings(req), inArray(events.id, parsed.data.ids)));
    await db.insert(reads).select(visible).onConflictDoNothing();
    res.sendStatus(204);
  } catch (error) {
    console.error('Failed to mark booking notifications as read:', error);
    res.status(500).json({ message: 'Could not mark notifications as read' });
  }
});
