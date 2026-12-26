import { randomUUID } from "node:crypto";
import { Router } from "express";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import {
  emailSends,
  emailActivity,
  emailContacts,
  triggerTasks,
  bouncedEmails,
  unsubscribeTokens,
} from "@shared/schema";
import { authenticateInternalService } from "../../middleware/internal-service-auth";
import { db } from "../../db";
import { asyncHandler } from "../../utils/asyncHandler";

export const composeDelivery = Router();
composeDelivery.use(authenticateInternalService);

const batch = z.object({ tenantId: z.string().min(1), jobId: z.string().uuid() });
const claim = batch.extend({ ids: z.array(z.string().uuid()).min(1).max(25) });
const finish = batch.extend({
  last: z.boolean(),
  results: z
    .array(
      z.object({
        id: z.string().uuid(),
        success: z.boolean(),
        senderEmail: z.string().email().optional(),
        provider: z.string().optional(),
        providerId: z.string().optional(),
        error: z.string().optional(),
      }),
    )
    .max(25),
});

// The queue carries only tracking IDs. Recheck each contact just before delivery
// and atomically claim pending rows so a replay cannot send a second copy.
composeDelivery.post(
  "/claim",
  asyncHandler(async (req, res) => {
    const { tenantId, ids, jobId } = claim.parse(req.body);
    const recipients = await db.transaction(async (tx) => {
      const rows = await tx
        .update(emailSends)
        .set({ sendAttempts: 1, updatedAt: new Date() })
        .where(
          and(
            eq(emailSends.tenantId, tenantId),
            inArray(emailSends.id, ids),
            eq(emailSends.emailType, "promotional"),
            eq(emailSends.status, "pending"),
            eq(emailSends.sendAttempts, 0),
          ),
        )
        .returning({
          id: emailSends.id,
          email: emailSends.recipientEmail,
          contactId: emailSends.contactId,
          shopId: emailSends.shopId,
        });
      if (!rows.length) return [];

      const contacts = await tx
        .select({
          id: emailContacts.id,
          email: emailContacts.email,
          shopId: emailContacts.shopId,
          firstName: emailContacts.firstName,
          lastName: emailContacts.lastName,
        })
        .from(emailContacts)
        .where(
          and(
            eq(emailContacts.tenantId, tenantId),
            eq(emailContacts.status, "active"),
            eq(emailContacts.prefMarketing, true),
            inArray(
              emailContacts.id,
              rows.flatMap((r) => (r.contactId ? [r.contactId] : [])),
            ),
            sql`NOT EXISTS (SELECT 1 FROM ${bouncedEmails}
        WHERE ${bouncedEmails.isActive} AND lower(trim(${bouncedEmails.email})) = lower(trim(${emailContacts.email})))`,
          ),
        );
      const skipped: string[] = [];
      const ready = rows.flatMap((row) => {
        const contact = contacts.find((c) => c.id === row.contactId);
        if (!contact || contact.shopId !== row.shopId || contact.email.trim().toLowerCase() !== row.email) {
          skipped.push(row.id);
          return [];
        }
        return [
          {
            id: row.id,
            contactId: contact.id,
            email: row.email,
            firstName: contact.firstName,
            lastName: contact.lastName,
            token: randomUUID(),
          },
        ];
      });
      if (skipped.length) {
        await tx
          .update(emailSends)
          .set({ status: "suppressed", errorMessage: "Recipient no longer eligible", updatedAt: new Date() })
          .where(inArray(emailSends.id, skipped));
      }
      if (ready.length) {
        await tx
          .insert(unsubscribeTokens)
          .values(ready.map(({ contactId, token }) => ({ tenantId, contactId, token })));
      }
      await tx
        .update(triggerTasks)
        .set({ status: "running", startedAt: sql`coalesce(${triggerTasks.startedAt}, now())` })
        .where(and(eq(triggerTasks.tenantId, tenantId), eq(triggerTasks.id, jobId)));
      return ready;
    });
    res.json({ recipients });
  }),
);

composeDelivery.post(
  "/finish",
  asyncHandler(async (req, res) => {
    const { tenantId, jobId, results, last } = finish.parse(req.body);
    await db.transaction(async (tx) => {
      const now = new Date();
      for (const result of results) {
        const status = result.success ? "sent" : "failed";
        const [row] = await tx
          .update(emailSends)
          .set({
            status,
            sentAt: result.success ? now : null,
            updatedAt: now,
            senderEmail: result.senderEmail,
            provider: result.provider,
            providerMessageId: result.providerId,
            errorMessage: result.error?.slice(0, 1000),
          })
          .where(
            and(
              eq(emailSends.id, result.id),
              eq(emailSends.tenantId, tenantId),
              eq(emailSends.emailType, "promotional"),
              eq(emailSends.sendAttempts, 1),
              eq(emailSends.status, "pending"),
            ),
          )
          .returning({ contactId: emailSends.contactId, subject: emailSends.subject });
        if (!row?.contactId) continue;
        if (result.success) {
          await tx
            .update(emailContacts)
            .set({ emailsSent: sql`coalesce(${emailContacts.emailsSent}, 0) + 1`, lastActivity: now })
            .where(and(eq(emailContacts.id, row.contactId), eq(emailContacts.tenantId, tenantId)));
        }
        await tx.insert(emailActivity).values({
          tenantId,
          contactId: row.contactId,
          activityType: status,
          occurredAt: now,
          activityData: JSON.stringify({
            source: "compose",
            subject: row.subject,
            jobId,
            emailTrackingId: result.id,
            providerMessageId: result.providerId,
          }),
        });
      }
      if (last) {
        await tx
          .update(triggerTasks)
          .set({ status: "completed", completedAt: now })
          .where(and(eq(triggerTasks.tenantId, tenantId), eq(triggerTasks.id, jobId)));
      }
    });
    res.json({ success: true });
  }),
);
