import { Router } from 'express';
import { and, asc, eq } from 'drizzle-orm';
import { fromZonedTime } from 'date-fns-tz';
import { z } from 'zod';
import { emailContacts, yearlyContactEmails } from '@shared/schema';
import { db } from '../../db';
import { authenticateToken, requirePermission, requireTenant } from '../../middleware/auth-middleware';
import { requireTrustedOrigin } from '../../middleware/trusted-origin';
import { asyncHandler } from '../../utils/asyncHandler';
import { nextYearlyDate } from '../../utils/yearlyDate';
import { sanitizeEmailHtml } from './emailUtils';

// Emails a customer gets on the same day every year. Sent by YearlyContactWorker.
export const yearlyContactRoutes = Router();

const isTimezone = (timezone: string) => {
  try {
    return !!new Intl.DateTimeFormat('en-US', { timeZone: timezone });
  } catch {
    return false;
  }
};

const yearlySchema = z.object({
  subject: z.string().trim().min(1).max(500),
  html: z.string().min(1).max(500_000),
  date: z.string().date(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  timezone: z.string().refine(isTimezone),
});

const findContact = (id: string, tenantId: string) => db.query.emailContacts.findFirst({
  where: and(eq(emailContacts.id, id), eq(emailContacts.tenantId, tenantId)),
  columns: { id: true, status: true },
});

yearlyContactRoutes.get('/email-contacts/:id/yearly', authenticateToken, requireTenant, requirePermission('contacts.view'),
  asyncHandler(async (req: any, res) => {
    const yearly = await db.select().from(yearlyContactEmails)
      .where(and(eq(yearlyContactEmails.contactId, req.params.id), eq(yearlyContactEmails.tenantId, req.user.tenantId)))
      .orderBy(asc(yearlyContactEmails.nextSendAt));
    res.json({ yearly });
  }));

yearlyContactRoutes.post('/email-contacts/:id/yearly', authenticateToken, requireTenant, requirePermission('emails.send'), requirePermission('contacts.edit'), requireTrustedOrigin,
  asyncHandler(async (req: any, res) => {
    const input = yearlySchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ message: 'Check the subject, message, date, time and timezone' });
    const { subject, date, time, timezone } = input.data;

    const contact = await findContact(req.params.id, req.user.tenantId);
    if (!contact) return res.status(404).json({ message: 'Contact not found' });
    if (['unsubscribed', 'bounced', 'suppressed'].includes(contact.status)) {
      return res.status(403).json({ message: `Cannot schedule yearly contact with a ${contact.status} contact` });
    }

    // The picked date is the first send. A past one, such as an anniversary, starts at its next return.
    const [, month, day] = date.split('-').map(Number);
    const first = fromZonedTime(`${date}T${time}:00`, timezone).getTime() - 1;
    const [yearly] = await db.insert(yearlyContactEmails).values({
      tenantId: req.user.tenantId,
      contactId: contact.id,
      createdBy: req.user.id,
      subject,
      html: sanitizeEmailHtml(input.data.html),
      month, day, time, timezone,
      nextSendAt: nextYearlyDate({ month, day, time, timezone }, new Date(Math.max(Date.now(), first))),
    }).returning();
    res.status(201).json({ yearly });
  }));

yearlyContactRoutes.delete('/email-contacts/:id/yearly/:yearlyId', authenticateToken, requireTenant, requirePermission('contacts.edit'), requireTrustedOrigin,
  asyncHandler(async (req: any, res) => {
    const removed = await db.delete(yearlyContactEmails).where(and(
      eq(yearlyContactEmails.id, req.params.yearlyId),
      eq(yearlyContactEmails.contactId, req.params.id),
      eq(yearlyContactEmails.tenantId, req.user.tenantId),
    )).returning({ id: yearlyContactEmails.id });
    if (!removed.length) return res.status(404).json({ message: 'Yearly email not found' });
    res.json({ message: 'Yearly email stopped' });
  }));
