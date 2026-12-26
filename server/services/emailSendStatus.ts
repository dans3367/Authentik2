import { and, eq, inArray, sql } from 'drizzle-orm';
import { emailActivity, emailSends, triggerTasks } from '@shared/schema';
import type { db } from '../db';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Send = typeof emailSends.$inferSelect;
type Update = {
  status: 'pending' | 'sent' | 'delivered' | 'bounced' | 'failed' | 'suppressed';
  senderEmail?: string;
  provider?: string;
  providerMessageId?: string;
  errorMessage?: string;
  scheduledForUTC?: string;
  timezone?: string;
  occurredAt?: Date;
};

// The tracking ID is unique to one occurrence, even when two emails to the
// same contact have identical subjects and send times. Older runs only carry
// this ID in their stored payload. A deleted contact can leave contactId null.
export async function syncScheduledTask(tx: Transaction, send: Send) {
  if (send.emailType !== 'scheduled' && send.emailType !== 'yearly_contact') return;
  const running = send.status === 'pending';
  const success = send.status === 'sent' || send.status === 'delivered';
  const now = new Date();
  await tx.update(triggerTasks).set({
    status: running ? 'running' : success ? 'completed' : 'failed',
    startedAt: running ? sql`coalesce(${triggerTasks.startedAt}, ${now.toISOString()}::timestamp)` : undefined,
    completedAt: running ? null : send.sentAt ?? now,
    errorCode: send.status === 'suppressed' ? 'suppressed' : null,
    errorMessage: running || success ? null : send.errorMessage,
    updatedAt: now,
  }).where(and(
    eq(triggerTasks.tenantId, send.tenantId),
    eq(triggerTasks.taskId, 'schedule-contact-email'),
    eq(triggerTasks.relatedType, 'scheduled_email'),
    send.contactId ? eq(triggerTasks.relatedId, send.contactId) : undefined,
    inArray(triggerTasks.status, ['pending', 'triggered', 'running']),
    sql`${triggerTasks.payload}::jsonb ->> 'emailTrackingId' = ${send.id}`,
  ));
}

// Serialize callbacks for the same send. A retry after a lost HTTP response
// must not reset a delivery, increment counters twice or change a provider ID.
export async function recordSendStatus(tx: Transaction, id: string, update: Update) {
  const [previous] = await tx.select().from(emailSends).where(eq(emailSends.id, id)).for('update');
  if (!previous) return null;
  const { status, providerMessageId, errorMessage } = update;
  const scheduled = previous.emailType === 'scheduled' || previous.emailType === 'yearly_contact';
  const accepted = previous.status === 'sent' || previous.status === 'delivered';
  const providerUpdate = (status === 'bounced' || (previous.status === 'sent' && status === 'delivered')) &&
    (!previous.providerMessageId || previous.providerMessageId === providerMessageId);
  const terminal = ['bounced', 'complained', 'suppressed'].includes(previous.status) ||
    (scheduled && previous.status === 'failed');
  if (terminal || (accepted && !providerUpdate)) {
    await syncScheduledTask(tx, previous);
    return { row: previous, changed: false };
  }

  const now = new Date();
  const occurredAt = update.occurredAt ?? now;
  const [row] = await tx.update(emailSends).set({
    status, updatedAt: now,
    senderEmail: update.senderEmail, provider: update.provider,
    providerMessageId: providerMessageId || undefined,
    errorMessage: errorMessage ? String(errorMessage).slice(0, 1000) : null,
    sentAt: status === 'sent' ? occurredAt : undefined,
    deliveredAt: status === 'delivered' ? now : undefined,
  }).where(and(eq(emailSends.id, id), eq(emailSends.tenantId, previous.tenantId))).returning();
  await syncScheduledTask(tx, row);
  // New scheduled workers submit activity in the same signed callback.
  // Older runs still use the separate log-email-activity endpoint.
  if (scheduled && update.scheduledForUTC && row.contactId && status !== 'pending') {
    await tx.insert(emailActivity).values({
      tenantId: row.tenantId, contactId: row.contactId, activityType: status, occurredAt,
      activityData: JSON.stringify({
        type: 'scheduled-email', subject: row.subject, to: row.recipientEmail,
        scheduledFor: update.scheduledForUTC, timezone: update.timezone,
        providerMessageId: row.providerMessageId, emailTrackingId: row.id, error: row.errorMessage,
      }),
    });
  }
  return { row, changed: true };
}
