import { mailBackend } from '@shared/mail/backend';
import { deliverySender } from '../../services/senderSettings';
import type { Provider } from '@shared/mail/types';
import { birthdayCardSender } from '@shared/customerEmailSender';
import { getCustomerEmailBusiness } from '../../utils/emailBranding';
import { birthdayRecipient, prepareBirthdayTheme } from '../../utils/birthdayCardEmail';
import { cardEmailText } from '@shared/cardEmail';
import { Router } from 'express';
import { db } from '../../db';
import { sql, eq, and, or, isNull, inArray } from 'drizzle-orm';
import { emailContacts, emailLists, bouncedEmails, contactListMemberships, contactTagAssignments, contactTags, emailActivity, tenants, emailSends, emailContent, companies, masterEmailDesign, triggerTasks, birthdaySettings, unsubscribeTokens, shops, yearlyContactEmails } from '@shared/schema';
import { authenticateToken, requireTenant, requirePermission, requestPermissions } from '../../middleware/auth-middleware';
import { requireTrustedOrigin } from '../../middleware/trusted-origin';
import { sanitizeString, sanitizeEmail, escapeLikePattern } from '../../utils/sanitization';
import { LANGUAGE_NAMES } from '../../utils/translationService';
import { storage } from '../../storage';
import crypto from 'crypto';
import { logActivity, computeChanges } from '../../utils/activityLogger';
import { emailAttachmentUpload, validateAttachmentSize, validateAttachmentContent, filesToBase64Attachments, handleEmailAttachmentError } from '../../middleware/emailAttachmentUpload';
import { fromZonedTime } from 'date-fns-tz';
import { wrapNewsletterContent } from '../../utils/newsletterEmailWrapper';
import { birthdayCardSubject, replaceEmailPlaceholders } from '../../utils/emailPlaceholders';
import { appendPromotionTermsLink, designedPromotionEmail } from '../../utils/promotionTerms';
import { sanitizeEmailHtml, sanitizeFontFamily, escapeHtml, isValidHttpUrl, maskEmail, renderBirthdayTemplate, enqueuePromotionalEmailJob } from './emailUtils';
import { resolveShopId } from '../../utils/defaultShop';
import {
  trackEmailBatch,
  buildCampaignId,
} from '../../utils/convexEmailTracker';
import multer from 'multer';
import Papa from 'papaparse';

export const contactRoutes = Router();

const EMAIL_ADDRESS_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SCHEDULE_CONTACT_EMAIL_MAX_DELAY_MS = 30 * 24 * 60 * 60 * 1000;

function parseStringList(value: unknown): string[] {
  if (!value) return [];

  if (Array.isArray(value)) {
    return value.flatMap(item => parseStringList(item));
  }

  if (typeof value !== 'string') return [];

  const trimmed = value.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parseStringList(parsed);
    } catch {
      // Fall through to delimiter parsing.
    }
  }

  return trimmed.split(/[,\s;]+/).map(item => item.trim()).filter(Boolean);
}

function uniqueStrings(values: string[]): string[] {
  return Array.from(new Set(values));
}

// Get email contacts
contactRoutes.get("/email-contacts", authenticateToken, requireTenant, requirePermission('contacts.view'), async (req: any, res) => {
  try {
    const { page = 1, limit = 10, search, tags, lists, status, statsOnly, allShops: allShopsParam } = req.query;

    // If statsOnly is requested, return only statistics
    if (statsOnly === 'true') {
      const stats = await storage.getEmailContactStats(req.user.tenantId, req.shopId);
      return res.json({ stats });
    }

    const parsedPage = Math.max(1, Math.floor(Number(page)) || 1);
    const parsedLimit = Math.min(200, Math.max(1, Math.floor(Number(limit)) || 10));
    const offset = (parsedPage - 1) * parsedLimit;

    let whereClause = sql`${emailContacts.tenantId} = ${req.user.tenantId}`;

    // Shop-level filtering when a specific shop is selected.
    // allShops=true bypasses per-shop filtering so the segmentation modal can show
    // contacts across all shops — restricted to privileged roles only.
    const allowAllShops =
      allShopsParam === 'true' &&
      ['Administrator', 'Owner', 'Manager'].includes(req.user.role || '');

    if (req.shopId && !allowAllShops) {
      whereClause = sql`${whereClause} AND ${emailContacts.shopId} = ${req.shopId}`;
    }

    if (search) {
      const sanitizedSearch = escapeLikePattern(sanitizeString(search as string) || '');
      whereClause = sql`${whereClause} AND (
        ${emailContacts.email} ILIKE ${`%${sanitizedSearch}%`} OR
        concat_ws(' ', ${emailContacts.firstName}, ${emailContacts.lastName}) ILIKE ${`%${sanitizedSearch}%`}
      )`;
    }

    if (status) {
      const allowedStatuses = ['active', 'unsubscribed', 'bounced', 'pending', 'suppressed'];
      if (!allowedStatuses.includes(status as string)) {
        return res.status(400).json({ message: `Invalid status. Must be one of: ${allowedStatuses.join(', ')}` });
      }
      whereClause = sql`${whereClause} AND ${emailContacts.status} = ${status}`;
    }

    const contactsData = await db.query.emailContacts.findMany({
      where: whereClause,
      columns: {
        id: true,
        tenantId: true,
        shopId: true,
        email: true,
        firstName: true,
        lastName: true,
        status: true,
        address: true,
        city: true,
        state: true,
        zipCode: true,
        country: true,
        phoneNumber: true,
        preferredLanguage: true,
        addedDate: true,
        lastActivity: true,
        emailsSent: true,
        emailsOpened: true,
        birthday: true,
        birthdayEmailEnabled: true,
        birthdayUnsubscribedAt: true,
        consentGiven: true,
        consentDate: true,
        consentMethod: true,
        consentIpAddress: true,
        consentUserAgent: true,
        addedByUserId: true,
        createdAt: true,
        updatedAt: true,
      },
      with: {
        tagAssignments: {
          columns: {
            id: true,
          },
          with: {
            tag: {
              columns: {
                id: true,
                name: true,
                color: true,
              },
            },
          },
        },
        listMemberships: {
          columns: {
            id: true,
          },
          with: {
            list: {
              columns: {
                id: true,
                name: true,
                description: true,
              },
            },
          },
        },
      },
      orderBy: sql`${emailContacts.createdAt} DESC, ${emailContacts.id} DESC`,
      limit: parsedLimit,
      offset,
    });

    const [totalCountResult] = await db.select({
      count: sql<number>`count(*)`,
    }).from(emailContacts).where(whereClause);

    // Transform the data to match frontend expectations
    const transformedContacts = contactsData.map((contact: any) => {
      // Extract and transform the relationship data
      const tags = contact.tagAssignments?.map((assignment: any) => assignment.tag).filter(Boolean) || [];
      const lists = contact.listMemberships?.map((membership: any) => membership.list).filter(Boolean) || [];

      // Remove the backend-specific relationship fields and add frontend-compatible ones
      const { tagAssignments, listMemberships, ...contactData } = contact;

      return {
        ...contactData,
        tags,
        lists,
      };
    });

    res.json({
      contacts: transformedContacts,
      pagination: {
        page: parsedPage,
        limit: parsedLimit,
        total: totalCountResult.count,
        pages: Math.ceil(totalCountResult.count / parsedLimit),
      },
    });
  } catch (error) {
    console.error('Get email contacts error:', error);
    res.status(500).json({ message: 'Failed to get email contacts' });
  }
});

// List all upcoming scheduled emails for the tenant (dashboard widget)
contactRoutes.get("/scheduled-emails/upcoming", authenticateToken, requireTenant, requirePermission('contacts.view'), requirePermission('emails.view'), async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;
    const limit = Math.max(1, Math.min(parseInt(req.query.limit as string) || 10, 50));
    const offset = (value: unknown) => {
      const n = Number(value);
      return Number.isSafeInteger(n) && n > 0 ? n : 0;
    };
    const taskOffset = offset(req.query.taskOffset);
    const yearlyOffset = offset(req.query.yearlyOffset);

    // Query trigger_tasks for all pending/triggered scheduled emails for this tenant
    const shopFilter = req.shopId ? sql` AND ${triggerTasks.shopId} = ${req.shopId}` : sql``;
    const tasks = await db.query.triggerTasks.findMany({
      where: sql`${triggerTasks.tenantId} = ${tenantId}
        AND ${triggerTasks.relatedType} = 'scheduled_email'
        AND ${triggerTasks.status} IN ('pending', 'triggered', 'running')
        AND ${triggerTasks.scheduledFor} > NOW()${shopFilter}`,
      orderBy: [triggerTasks.scheduledFor, triggerTasks.id],
      offset: taskOffset,
      limit: limit + 1,
    });

    // Collect unique contact IDs for batch lookup
    const contactIds = tasks.map((t: any) => t.relatedId).filter((id: any, i: number, arr: any[]) => id && arr.indexOf(id) === i);
    let contactMap: Record<string, { firstName: string | null; lastName: string | null; email: string }> = {};

    if (contactIds.length > 0) {
      const contacts = await db.query.emailContacts.findMany({
        where: sql`${emailContacts.id} IN ${contactIds} AND ${emailContacts.tenantId} = ${tenantId}`,
        columns: { id: true, firstName: true, lastName: true, email: true },
      });
      for (const c of contacts) {
        contactMap[c.id] = { firstName: c.firstName, lastName: c.lastName, email: c.email };
      }
    }

    const scheduled = tasks.map((t: any) => {
      let payload: any = {};
      try {
        payload = typeof t.payload === 'string' ? JSON.parse(t.payload) : t.payload || {};
      } catch { /* ignore parse errors */ }

      const contact = t.relatedId ? contactMap[t.relatedId] : null;

      return {
        id: t.runId || t.id,
        to: payload.to ? [payload.to] : [],
        subject: payload.subject || '',
        status: t.status,
        scheduledAt: t.scheduledFor?.toISOString() || payload.scheduledForUTC || '',
        createdAt: t.createdAt?.toISOString() || '',
        contactId: t.relatedId || null,
        contact: contact ? {
          firstName: contact.firstName,
          lastName: contact.lastName,
          email: contact.email,
        } : null,
        metadata: {
          timezone: payload.timezone,
          scheduledBy: payload.scheduledBy,
          taskLogId: t.id,
        },
      };
    });

    const yearly = await db
      .select({ yearly: yearlyContactEmails, contact: emailContacts })
      .from(yearlyContactEmails)
      .innerJoin(emailContacts, eq(emailContacts.id, yearlyContactEmails.contactId))
      .where(and(
        eq(yearlyContactEmails.tenantId, tenantId),
        sql`${yearlyContactEmails.nextSendAt} > NOW()`,
        req.shopId ? eq(emailContacts.shopId, req.shopId) : undefined,
      ))
      .orderBy(yearlyContactEmails.nextSendAt, yearlyContactEmails.id)
      .offset(yearlyOffset)
      .limit(limit + 1);

    const upcoming = [...scheduled, ...yearly.map(({ yearly: item, contact }) => ({
      id: item.id,
      to: [contact.email],
      subject: item.subject,
      status: 'pending',
      scheduledAt: item.nextSendAt.toISOString(),
      createdAt: item.createdAt?.toISOString() || '',
      contactId: contact.id,
      contact: { firstName: contact.firstName, lastName: contact.lastName, email: contact.email },
      metadata: { timezone: item.timezone },
    }))]
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

    // Advance each source only by the rows that made it into the merged page.
    const page = upcoming.slice(0, limit);
    const taskCount = page.filter(item => 'taskLogId' in item.metadata).length;
    const next = upcoming.length > limit ? {
      taskOffset: taskOffset + taskCount,
      yearlyOffset: yearlyOffset + page.length - taskCount,
    } : null;
    res.json({ scheduled: page, total: page.length, next });
  } catch (error) {
    console.error('❌ [ScheduledEmails] Failed to list upcoming scheduled emails:', error);
    res.status(500).json({ message: 'Failed to list upcoming scheduled emails' });
  }
});

// List scheduled emails for a specific contact (timeline)
contactRoutes.get("/email-contacts/:id/scheduled", authenticateToken, requireTenant, requirePermission('contacts.view'), requirePermission('emails.view'), async (req: any, res) => {
  try {
    const { id } = req.params;
    const tenantId = req.user.tenantId;

    // Query trigger_tasks for scheduled emails related to this contact
    const tasks = await db.query.triggerTasks.findMany({
      where: sql`${triggerTasks.tenantId} = ${tenantId}
        AND ${triggerTasks.relatedId} = ${id}
        AND ${triggerTasks.relatedType} = 'scheduled_email'
        AND ${triggerTasks.status} IN ('pending', 'triggered', 'running')`,
      orderBy: sql`${triggerTasks.scheduledFor} ASC`,
    });

    const scheduled = tasks.map((t: any) => {
      let payload: any = {};
      try {
        payload = typeof t.payload === 'string' ? JSON.parse(t.payload) : t.payload || {};
      } catch { /* ignore parse errors */ }

      return {
        id: t.runId || t.id,
        to: payload.to ? [payload.to] : [],
        subject: payload.subject || '',
        status: t.status,
        scheduledAt: t.scheduledFor?.toISOString() || payload.scheduledForUTC || '',
        createdAt: t.createdAt?.toISOString() || '',
        providerId: t.runId,
        metadata: {
          timezone: payload.timezone,
          scheduledBy: payload.scheduledBy,
          taskLogId: t.id,
        },
        html: payload.html,
      };
    });

    res.json({ scheduled });
  } catch (error) {
    console.error('❌ [ScheduledEmails] Failed to list scheduled emails:', error);
    res.status(500).json({ message: 'Failed to list scheduled emails' });
  }
});

// Emails that went out to a contact. Rows logged without a contact id are matched by address.
async function sentEmailsFilter(contactId: string, tenantId: string) {
  const contact = await db.query.emailContacts.findFirst({
    where: and(eq(emailContacts.id, contactId), eq(emailContacts.tenantId, tenantId)),
    columns: { id: true, email: true },
  });
  if (!contact) return null;

  return and(
    eq(emailSends.tenantId, tenantId),
    inArray(emailSends.status, ['sent', 'delivered', 'bounced', 'complained']),
    or(
      eq(emailSends.contactId, contact.id),
      and(
        isNull(emailSends.contactId),
        sql`LOWER(${emailSends.recipientEmail}) = ${String(contact.email).toLowerCase().trim()}`,
      ),
    ),
  );
}

// List emails already sent to a specific contact, newest first
contactRoutes.get("/email-contacts/:id/sent", authenticateToken, requireTenant, requirePermission('contacts.view'), requirePermission('emails.view'), async (req: any, res) => {
  try {
    const limit = Math.min(200, Math.max(1, Math.floor(Number(req.query.limit)) || 5));
    const filter = await sentEmailsFilter(req.params.id, req.user.tenantId);
    if (!filter) return res.status(404).json({ message: 'Contact not found' });

    const [emails, [{ total }]] = await Promise.all([
      db.select({
        id: emailSends.id,
        subject: emailSends.subject,
        status: emailSends.status,
        sentAt: emailSends.sentAt,
        createdAt: emailSends.createdAt,
      })
        .from(emailSends)
        .where(filter)
        .orderBy(sql`COALESCE(${emailSends.sentAt}, ${emailSends.createdAt}) DESC`)
        .limit(limit),
      db.select({ total: sql<number>`cast(count(*) as int)` }).from(emailSends).where(filter),
    ]);

    const saved = emails.length === 0 ? [] : await db.select({ emailSendId: emailContent.emailSendId })
      .from(emailContent)
      .where(and(
        inArray(emailContent.emailSendId, emails.map((email) => email.id)),
        sql`${emailContent.htmlContent} <> ''`,
      ));
    const savedIds = new Set(saved.map((row) => row.emailSendId));

    res.json({
      emails: emails.map(({ createdAt, ...email }) => ({
        ...email,
        sentAt: email.sentAt ?? createdAt,
        hasContent: savedIds.has(email.id),
      })),
      total,
    });
  } catch (error) {
    console.error('❌ [SentEmails] Failed to list sent emails:', error);
    res.status(500).json({ message: 'Failed to list sent emails' });
  }
});

// Read one email already sent to a specific contact
contactRoutes.get("/email-contacts/:id/sent/:emailId", authenticateToken, requireTenant, requirePermission('contacts.view'), requirePermission('emails.view'), async (req: any, res) => {
  try {
    const filter = await sentEmailsFilter(req.params.id, req.user.tenantId);
    if (!filter) return res.status(404).json({ message: 'Contact not found' });

    const [email] = await db.select({
      to: emailSends.recipientEmail,
      html: emailContent.htmlContent,
    })
      .from(emailSends)
      .innerJoin(emailContent, eq(emailContent.emailSendId, emailSends.id))
      .where(and(filter, eq(emailSends.id, req.params.emailId)))
      .limit(1);

    if (!email?.html) return res.status(404).json({ message: 'The content of this email was not saved' });
    res.json(email);
  } catch (error) {
    console.error('❌ [SentEmails] Failed to load sent email:', error);
    res.status(500).json({ message: 'Failed to load sent email' });
  }
});

// Update a scheduled email for a specific contact (cancel old + create new)
contactRoutes.put("/email-contacts/:id/scheduled/:queueId", authenticateToken, requireTenant, requirePermission('emails.send'), requirePermission('contacts.edit'), requireTrustedOrigin, async (req: any, res) => {
  try {
    const { queueId, id: contactId } = req.params;
    const tenantId = req.user.tenantId;
    const { subject, html, scheduleAt } = req.body;

    if (!subject && !html && !scheduleAt) {
      return res.status(400).json({ message: 'At least one of subject, html, or scheduleAt is required' });
    }

    const { cancelReminderRun, updateTriggerTaskStatus, triggerScheduleContactEmail } = await import('../../lib/trigger');

    // 1. Find the existing task
    const existingTask = await db.query.triggerTasks.findFirst({
      where: sql`(${triggerTasks.runId} = ${queueId} OR ${triggerTasks.id} = ${queueId})
        AND ${triggerTasks.tenantId} = ${tenantId}
        AND ${triggerTasks.relatedId} = ${contactId}`,
    });

    if (!existingTask) {
      return res.status(404).json({ message: 'Scheduled email not found for this contact' });
    }

    if (existingTask.status === 'running' || existingTask.status === 'triggered') {
      return res.status(409).json({ message: 'Cannot reschedule an email that is already being sent' });
    }

    // 2. Verify contact exists and belongs to tenant
    const contact = await db.query.emailContacts.findFirst({
      where: sql`${emailContacts.id} = ${contactId} AND ${emailContacts.tenantId} = ${tenantId}`,
    });

    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    // 3. Parse existing payload to merge with updates
    let existingPayload: any = {};
    try {
      existingPayload = typeof existingTask.payload === 'string' ? JSON.parse(existingTask.payload) : existingTask.payload || {};
    } catch { /* ignore */ }

    // Determine the new schedule date
    let scheduleDate: Date;
    if (scheduleAt) {
      scheduleDate = new Date(scheduleAt);
      if (isNaN(scheduleDate.getTime())) {
        return res.status(400).json({ message: 'Invalid schedule date' });
      }
      if (scheduleDate.getTime() < Date.now() + 30 * 1000) {
        return res.status(400).json({ message: 'Schedule time must be at least 30 seconds in the future' });
      }
    } else {
      // Keep original schedule time
      scheduleDate = existingTask.scheduledFor ? new Date(existingTask.scheduledFor) : new Date(existingPayload.scheduledForUTC);
      if (!scheduleDate || isNaN(scheduleDate.getTime())) {
        return res.status(400).json({ message: 'Cannot determine original schedule time; please provide scheduleAt' });
      }
      // Ensure it's still in the future
      if (scheduleDate.getTime() < Date.now() + 30 * 1000) {
        return res.status(400).json({ message: 'Original schedule time has passed; please provide a new scheduleAt' });
      }
    }

    const newSubject = subject || existingPayload.subject || 'No Subject';
    const newHtml = sanitizeEmailHtml(html || existingPayload.html || '');
    const timezone = existingPayload.timezone;

    // 4. Cancel the old Trigger.dev run
    if (queueId.startsWith('run_') || existingTask.runId) {
      const runIdToCancel = existingTask.runId || queueId;
      const cancelResult = await cancelReminderRun(runIdToCancel);
      if (!cancelResult.success) {
        console.error(`❌ [ScheduledEmails] Failed to cancel old run ${runIdToCancel}: ${cancelResult.error}`);
        return res.status(409).json({ message: 'Failed to cancel the existing scheduled email. Please try again.' });
      }
    }

    await updateTriggerTaskStatus({
      id: existingTask.id,
      status: 'cancelled',
    });

    console.log(`📅 [ScheduleEmail] Cancelled old scheduled email ${existingTask.id} for rescheduling`);

    // 5. Create a new scheduled email via Trigger.dev
    const emailTrackingId = crypto.randomUUID();

    const result = await triggerScheduleContactEmail({
      to: String(contact.email),
      subject: sanitizeString(newSubject) || 'No Subject',
      html: newHtml,
      text: existingPayload.text,
      scheduledForUTC: scheduleDate.toISOString(),
      timezone: timezone,
      contactId,
      tenantId,
      scheduledBy: req.user.id,
      emailTrackingId,
    });

    if (!result.success) {
      console.error(`❌ [ScheduleEmail] Failed to trigger rescheduled task: ${result.error}`);
      return res.status(503).json({ message: 'Email scheduling service unavailable', error: result.error });
    }

    console.log(`✅ [ScheduleEmail] Email rescheduled successfully, new runId: ${result.runId}`);

    // 6. Create tracking records
    try {
      await db.insert(emailSends).values({
        id: emailTrackingId,
        tenantId,
        recipientEmail: String(contact.email),
        recipientName: contact.firstName && contact.lastName
          ? `${contact.firstName} ${contact.lastName}`
          : contact.firstName || contact.lastName || null,
        senderEmail: 'admin@zendwise.com',
        subject: sanitizeString(newSubject) || 'No Subject',
        emailType: 'scheduled',
        provider: mailBackend().name,
        status: 'pending',
        contactId,
        sentAt: null,
      });

      await db.insert(emailActivity).values({
        tenantId,
        contactId,
        activityType: 'scheduled',
        activityData: JSON.stringify({
          subject: sanitizeString(newSubject) || 'No Subject',
          scheduledFor: scheduleDate.toISOString(),
          timezone,
          scheduledBy: req.user.id,
          runId: result.runId,
          taskLogId: result.taskLogId,
          rescheduledFrom: existingTask.id,
        }),
        occurredAt: new Date(),
      });
    } catch (trackingError) {
      console.error(`⚠️ [ScheduleEmail] Failed to create tracking records for rescheduled email:`, trackingError);
    }

    return res.json({
      message: 'Scheduled email updated',
      runId: result.runId,
      scheduledAt: scheduleDate.toISOString(),
    });
  } catch (error) {
    console.error('❌ [ScheduledEmails] Failed to update scheduled email:', error);
    res.status(500).json({ message: 'Failed to update scheduled email' });
  }
});

// Delete (cancel) a scheduled email for a specific contact
contactRoutes.delete("/email-contacts/:id/scheduled/:queueId", authenticateToken, requireTenant, requirePermission('contacts.edit'), requireTrustedOrigin, async (req: any, res) => {
  try {
    const { queueId, id: relatedId } = req.params;
    const tenantId = req.user.tenantId;

    // queueId could be a runId (run_xxx) or a trigger_tasks id
    const { cancelReminderRun, updateTriggerTaskStatus } = await import('../../lib/trigger');

    // Find the trigger_tasks record, ensuring it belongs to both the tenant AND the contact
    // Try by runId first, then by id
    const task = await db.query.triggerTasks.findFirst({
      where: sql`(${triggerTasks.runId} = ${queueId} OR ${triggerTasks.id} = ${queueId})
        AND ${triggerTasks.tenantId} = ${tenantId}
        AND ${triggerTasks.relatedId} = ${relatedId}`,
    });

    if (!task) {
      return res.status(404).json({
        message: 'Scheduled email not found for this contact'
      });
    }

    // After finding the task, verify contact ownership
    const contact = await db.query.emailContacts.findFirst({
      where: sql`${emailContacts.id} = ${relatedId} AND ${emailContacts.tenantId} = ${tenantId}`,
    });

    if (!contact) {
      return res.status(404).json({ message: 'Contact not found or access denied' });
    }

    // Verify scheduled email ownership (not contact ownership)
    // Fail closed: if we can't determine who scheduled the email, only admins/owners may cancel
    const isAdminOrOwner = ['Administrator', 'Owner'].includes(req.user.role || '');
    let scheduledByUserId: string | null = null;
    try {
      const taskPayload = typeof task.payload === 'string' ? JSON.parse(task.payload) : task.payload;
      // Try primary field first, then fall back to legacy fields
      scheduledByUserId = taskPayload?.scheduledBy
        ?? taskPayload?.owner
        ?? taskPayload?.createdBy
        ?? null;
    } catch {
      scheduledByUserId = null;
    }

    // Fail-closed: non-admin/non-owner users are blocked when scheduledBy is
    // missing (legacy task) or when it doesn't match the requesting user.
    if (!isAdminOrOwner) {
      if (!scheduledByUserId) {
        return res.status(403).json({
          message: 'Cannot determine the original scheduler — admin or owner approval is required to cancel this email',
        });
      }
      if (scheduledByUserId !== req.user.id) {
        return res.status(403).json({
          message: 'You can only cancel scheduled emails you created',
        });
      }
    }

    // Try to cancel the Trigger.dev run if it's a run ID
    if (queueId.startsWith('run_') || task.runId) {
      const runIdToCancel = task.runId || queueId;
      const cancelResult = await cancelReminderRun(runIdToCancel);
      if (!cancelResult.success) {
        console.warn(`⚠️ [ScheduledEmails] Could not cancel run ${runIdToCancel}: ${cancelResult.error}`);
      }
    }

    // Update the trigger_tasks record to cancelled status
    await updateTriggerTaskStatus({
      id: task.id,
      status: 'cancelled',
    });

    res.json({ message: 'Scheduled email cancelled', id: queueId });
  } catch (error) {
    console.error('❌ [ScheduledEmails] Failed to cancel scheduled email:', error);
    res.status(500).json({ message: 'Failed to cancel scheduled email' });
  }
});

// Get specific email contact
contactRoutes.get("/email-contacts/:id", authenticateToken, requireTenant, requirePermission('contacts.view'), async (req: any, res) => {
  try {
    const { id } = req.params;

    const contact = await db.query.emailContacts.findFirst({
      where: sql`${emailContacts.id} = ${id} AND ${emailContacts.tenantId} = ${req.user.tenantId}`,
      columns: {
        id: true,
        tenantId: true,
        shopId: true,
        email: true,
        firstName: true,
        lastName: true,
        status: true,
        address: true,
        city: true,
        state: true,
        zipCode: true,
        country: true,
        phoneNumber: true,
        preferredLanguage: true,
        addedDate: true,
        lastActivity: true,
        emailsSent: true,
        emailsOpened: true,
        birthday: true,
        birthdayEmailEnabled: true,
        dateOfBirth: true,
        birthdayUnsubscribedAt: true,
        consentGiven: true,
        consentDate: true,
        consentMethod: true,
        consentIpAddress: true,
        consentUserAgent: true,
        addedByUserId: true,
        prefMarketing: true,
        prefCustomerEngagement: true,
        prefNewsletters: true,
        prefSurveysForms: true,
        createdAt: true,
        updatedAt: true,
      },
      with: {
        tagAssignments: {
          with: {
            tag: true,
          },
        },
        listMemberships: {
          with: {
            list: true,
          },
        },
      },
    });

    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    // Transform the data to match frontend expectations
    const tags = contact.tagAssignments?.map((assignment: any) => assignment.tag).filter(Boolean) || [];
    const lists = contact.listMemberships?.map((membership: any) => membership.list).filter(Boolean) || [];

    // Look up shop name if shopId is set
    let shopName: string | null = null;
    if (contact.shopId) {
      const shop = await db.query.shops.findFirst({
        where: and(
          eq(shops.id, contact.shopId),
          eq(shops.tenantId, req.user.tenantId)
        ),
        columns: { name: true },
      });
      shopName = shop?.name ?? null;
    }

    const { tagAssignments, listMemberships, ...contactData } = contact;
    const transformedContact = {
      ...contactData,
      shopName,
      tags,
      lists,
    };

    res.json({ contact: transformedContact });
  } catch (error) {
    console.error('Get email contact error:', error);
    res.status(500).json({ message: 'Failed to get email contact' });
  }
});

// Get contact statistics
contactRoutes.get("/email-contacts/:id/stats", authenticateToken, requireTenant, requirePermission('contacts.view'), async (req: any, res) => {
  try {
    const { id } = req.params;

    const contact = await db.query.emailContacts.findFirst({
      where: sql`${emailContacts.id} = ${id} AND ${emailContacts.tenantId} = ${req.user.tenantId}`,
    });

    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    // Compute primary metrics from existing counters updated by webhooks
    const emailsSent = Number(contact.emailsSent || 0);
    const emailsOpened = Number(contact.emailsOpened || 0);

    // Derive rates
    const openRate = emailsSent > 0 ? Math.round((emailsOpened / emailsSent) * 100) : 0;

    // Optional: clicks from emailActivity table
    let emailsClicked = 0;
    try {
      const clickedResult = await db
        .select({ count: sql<number>`cast(count(*) as int)` })
        .from(emailActivity)
        .where(and(eq(emailActivity.contactId, id), eq(emailActivity.activityType, 'clicked')));
      emailsClicked = clickedResult?.[0]?.count ?? 0;
    } catch (e) {
      // Fallback silently if emailActivity is unavailable
      emailsClicked = 0;
    }
    const clickRate = emailsSent > 0 ? Math.round((emailsClicked / emailsSent) * 100) : 0;

    // Optional: basic bounce indicator from bouncedEmails table (by email)
    let emailsBounced = 0;
    try {
      if (contact.email) {
        const bounceCheck = await db
          .select()
          .from(bouncedEmails)
          .where(eq(bouncedEmails.email, contact.email))
          .limit(1);
        const bounceRecord = bounceCheck[0] || null;
        emailsBounced = bounceRecord ? 1 : 0;
      }
    } catch (e) {
      emailsBounced = 0;
    }
    const bounceRate = emailsSent > 0 ? Math.round((emailsBounced / emailsSent) * 100) : 0;

    const stats = {
      emailsSent,
      emailsOpened,
      openRate,
      emailsClicked,
      clickRate,
      emailsBounced,
      bounceRate,
    };

    res.json({ stats });
  } catch (error) {
    console.error('Get contact stats error:', error);
    res.status(500).json({ message: 'Failed to get contact statistics' });
  }
});

// Create email contact with batch operations
contactRoutes.post("/email-contacts", authenticateToken, requireTenant, requirePermission('contacts.create'), async (req: any, res) => {
  try {
    const { email, firstName, lastName, tags, lists, status, consentGiven, consentMethod, consentIpAddress, consentUserAgent, address, city, state, zipCode, country, phoneNumber, dateOfBirth, preferredLanguage, shopId: bodyShopId } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const sanitizedEmail = sanitizeEmail(email);
    const sanitizedFirstName = firstName ? sanitizeString(firstName) : null;
    const sanitizedLastName = lastName ? sanitizeString(lastName) : null;
    const sanitizedAddress = address ? sanitizeString(address) : null;
    const sanitizedCity = city ? sanitizeString(city) : null;
    const sanitizedState = state ? sanitizeString(state) : null;
    const sanitizedZipCode = zipCode ? sanitizeString(zipCode) : null;
    const sanitizedCountry = country ? sanitizeString(country) : null;
    const sanitizedPhoneNumber = phoneNumber ? sanitizeString(phoneNumber) : null;

    // Validate dateOfBirth format if provided
    let validatedDateOfBirth = null;
    if (dateOfBirth) {
      const isValidDob = typeof dateOfBirth === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth);
      if (!isValidDob) {
        return res.status(400).json({ message: 'Date of birth must be in YYYY-MM-DD format' });
      }
      // Verify it's a valid date
      const parsedDate = new Date(dateOfBirth);
      if (isNaN(parsedDate.getTime())) {
        return res.status(400).json({ message: 'Date of birth is not a valid date' });
      }
      validatedDateOfBirth = dateOfBirth;
    }

    // Check if contact already exists
    const existingContact = await db.query.emailContacts.findFirst({
      where: sql`${emailContacts.email} = ${sanitizedEmail} AND ${emailContacts.tenantId} = ${req.user.tenantId}`,
    });

    if (existingContact) {
      return res.status(400).json({ message: 'Contact already exists' });
    }

    const now = new Date();

    const permissions = await requestPermissions(req);
    // A relationship must never link a newly created contact to another
    // tenant's tag or list, even if the caller knows its ID.
    for (const [ids, table, allowed] of [
      [tags, contactTags, permissions['tags.view']],
      [lists, emailLists, permissions['segments.view']],
    ] as const) {
      if (ids == null) continue;
      if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string')) {
        return res.status(400).json({ message: 'Invalid tag or list IDs' });
      }
      if (ids.length === 0) continue;
      if (!allowed) return res.status(403).json({ message: 'Cannot assign tags or lists' });
      const matches = await db.select({ id: table.id }).from(table)
        .where(and(eq(table.tenantId, req.user.tenantId), inArray(table.id, ids)));
      if (matches.length !== ids.length) return res.status(400).json({ message: 'Invalid tag or list IDs' });
    }

    // Use a transaction for batch operations
    const result = await db.transaction(async (tx: any) => {
      // Validate status if provided
      const contactStatus = status || 'active';
      const allowedStatuses = ['active', 'unsubscribed', 'bounced', 'pending', 'suppressed'];
      if (!allowedStatuses.includes(contactStatus)) {
        throw new Error(`Invalid status. Must be one of: ${allowedStatuses.join(', ')}`);
      }

      // Resolve shopId: prefer explicit body shopId, then header, then tenant default
      const contactShopId = await resolveShopId(bodyShopId || req.shopId, req.user.tenantId);

      // Create the contact
      const newContact = await tx.insert(emailContacts).values({
        tenantId: req.user.tenantId,
        shopId: contactShopId,
        email: sanitizedEmail,
        firstName: sanitizedFirstName,
        lastName: sanitizedLastName,
        status: contactStatus,
        consentGiven: consentGiven || false,
        consentMethod: consentMethod || null,
        consentDate: consentGiven ? now : null,
        consentIpAddress: consentGiven ? (req.ip || req.headers['x-forwarded-for']?.split(',')[0] || null) : null,
        consentUserAgent: consentGiven ? (req.headers['user-agent'] || null) : null,
        addedByUserId: req.user.id,
        address: sanitizedAddress,
        city: sanitizedCity,
        state: sanitizedState,
        zipCode: sanitizedZipCode,
        country: sanitizedCountry,
        phoneNumber: sanitizedPhoneNumber,
        dateOfBirth: validatedDateOfBirth,
        preferredLanguage: (preferredLanguage && preferredLanguage in LANGUAGE_NAMES) ? preferredLanguage : 'en',
        createdAt: now,
        updatedAt: now,
      }).returning();

      const contact = newContact[0];

      // Batch insert tags if provided
      if (tags && Array.isArray(tags) && tags.length > 0) {
        const tagAssignments = tags.map(tagId => ({
          tenantId: req.user.tenantId,
          contactId: contact.id,
          tagId,
          assignedAt: now,
        }));
        await tx.insert(contactTagAssignments).values(tagAssignments);
      }

      // Batch insert list memberships if provided
      if (lists && Array.isArray(lists) && lists.length > 0) {
        const listMemberships = lists.map(listId => ({
          tenantId: req.user.tenantId,
          contactId: contact.id,
          listId,
          addedAt: now,
        }));
        await tx.insert(contactListMemberships).values(listMemberships);
      }

      return contact;
    });

    // Log activity
    await logActivity({
      tenantId: req.user.tenantId,
      userId: req.user.id,
      entityType: 'contact',
      entityId: result.id,
      entityName: `${result.firstName || ''} ${result.lastName || ''}`.trim() || '[Contact]',
      activityType: 'created',
      description: `Contact was created`,
      metadata: {
        // PII redacted for GDPR/CCPA compliance
        contactId: result.id,
        status: result.status,
        consentGiven: result.consentGiven,
        tagsCount: tags?.length || 0,
        listsCount: lists?.length || 0,
      },
      req,
    });

    res.status(201).json(result);

    // Auto-send birthday card if DOB matches today or yesterday
    if (validatedDateOfBirth && result.status === 'active' && permissions['emails.send'] && permissions['birthdays.manage']) {
      autoSendBirthdayCard(result, req.user.tenantId).catch(err => {
        console.error(`[AutoBirthday] Error auto-sending birthday card:`, err);
      });
    }
  } catch (error) {
    console.error('Create email contact error:', error);
    res.status(500).json({ message: 'Failed to create email contact' });
  }
});

// CSV file upload middleware for bulk import
const csvUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'text/csv' && !file.originalname.toLowerCase().endsWith('.csv')) {
      cb(new Error('Only CSV files are allowed'));
      return;
    }
    cb(null, true);
  },
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
}).single('file');

// Bulk import contacts from CSV
contactRoutes.post("/email-contacts/bulk-import", authenticateToken, requireTenant, requirePermission('contacts.import'), requirePermission('contacts.create'), (req: any, res: any) => {
  csvUpload(req, res, async (uploadErr: any) => {
    if (uploadErr) {
      if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'File too large. Maximum size is 10MB.' });
      }
      return res.status(400).json({ message: uploadErr.message || 'File upload failed' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No CSV file provided' });
    }

    try {
      const csvText = req.file.buffer.toString('utf-8');
      const parsed = Papa.parse<Record<string, string>>(csvText, {
        header: true,
        skipEmptyLines: true,
        transformHeader: (h: string) => h.trim().toLowerCase().replace(/\s+/g, '_'),
      });

      if (parsed.errors.length > 0 && parsed.data.length === 0) {
        return res.status(400).json({
          message: 'Failed to parse CSV file',
          errors: parsed.errors.slice(0, 5).map(e => e.message),
        });
      }

      const rows = parsed.data;
      if (rows.length === 0) {
        return res.status(400).json({ message: 'CSV file contains no data rows' });
      }

      if (rows.length > 5000) {
        return res.status(400).json({ message: 'Maximum 5,000 contacts per import. Please split your file.' });
      }

      // Column mapping: support common variations
      const colMap = (row: Record<string, string>, keys: string[]): string | undefined => {
        for (const k of keys) {
          if (row[k] !== undefined && row[k] !== '') return row[k].trim();
        }
        return undefined;
      };

      const tenantId = req.user.tenantId;
      const now = new Date();
      const importShopId = await resolveShopId(req.shopId, tenantId);

      // Fetch existing emails for this tenant to check duplicates
      const existingEmails = new Set<string>();
      const existingRows = await db.query.emailContacts.findMany({
        where: sql`${emailContacts.tenantId} = ${tenantId}`,
        columns: { email: true },
      });
      for (const r of existingRows) {
        existingEmails.add(r.email.toLowerCase());
      }

      const results = {
        total: rows.length,
        created: 0,
        skipped: 0,
        errors: [] as Array<{ row: number; email?: string; reason: string }>,
      };

      // Process in batches of 100
      const BATCH_SIZE = 100;
      for (let i = 0; i < rows.length; i += BATCH_SIZE) {
        const batch = rows.slice(i, i + BATCH_SIZE);
        const toInsert: any[] = [];

        for (let j = 0; j < batch.length; j++) {
          const row = batch[j];
          const rowNum = i + j + 2; // +2 for 1-indexed + header row

          const rawEmail = colMap(row, ['email', 'email_address', 'e-mail', 'e_mail']);
          if (!rawEmail) {
            results.errors.push({ row: rowNum, reason: 'Missing email address' });
            results.skipped++;
            continue;
          }

          const email = sanitizeEmail(rawEmail);
          if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            results.errors.push({ row: rowNum, email: rawEmail, reason: 'Invalid email address' });
            results.skipped++;
            continue;
          }

          if (existingEmails.has(email.toLowerCase())) {
            results.errors.push({ row: rowNum, email, reason: 'Duplicate — contact already exists' });
            results.skipped++;
            continue;
          }

          // Mark as seen to catch in-file duplicates
          existingEmails.add(email.toLowerCase());

          const firstName = colMap(row, ['first_name', 'firstname', 'first', 'given_name']);
          const lastName = colMap(row, ['last_name', 'lastname', 'last', 'surname', 'family_name']);
          const phone = colMap(row, ['phone', 'phone_number', 'phonenumber', 'telephone', 'mobile']);
          const address = colMap(row, ['address', 'street', 'street_address']);
          const city = colMap(row, ['city', 'town']);
          const state = colMap(row, ['state', 'province', 'region']);
          const zipCode = colMap(row, ['zip', 'zip_code', 'zipcode', 'postal_code', 'postalcode']);
          const country = colMap(row, ['country']);
          const dob = colMap(row, ['date_of_birth', 'dob', 'dateofbirth', 'birthday', 'birth_date', 'birthdate']);
          const status = colMap(row, ['status']);

          // Validate date of birth if provided
          let validatedDob: string | null = null;
          if (dob) {
            // Try to parse various date formats
            let parsed: Date | null = null;
            if (/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
              parsed = new Date(dob);
            } else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dob)) {
              const [m, d, y] = dob.split('/');
              parsed = new Date(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`);
            } else if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(dob)) {
              const [m, d, y] = dob.split('-');
              parsed = new Date(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`);
            }
            if (parsed && !isNaN(parsed.getTime())) {
              validatedDob = parsed.toISOString().split('T')[0];
            }
          }

          // Validate status
          const allowedStatuses = ['active', 'unsubscribed', 'bounced', 'pending', 'suppressed'];
          const contactStatus = status && allowedStatuses.includes(status.toLowerCase()) ? status.toLowerCase() : 'active';

          toInsert.push({
            tenantId,
            shopId: importShopId,
            email,
            firstName: firstName ? sanitizeString(firstName) : null,
            lastName: lastName ? sanitizeString(lastName) : null,
            phoneNumber: phone ? sanitizeString(phone) : null,
            address: address ? sanitizeString(address) : null,
            city: city ? sanitizeString(city) : null,
            state: state ? sanitizeString(state) : null,
            zipCode: zipCode ? sanitizeString(zipCode) : null,
            country: country ? sanitizeString(country) : null,
            dateOfBirth: validatedDob,
            status: contactStatus,
            consentGiven: true,
            consentMethod: 'import',
            consentDate: now,
            addedByUserId: req.user.id,
            createdAt: now,
            updatedAt: now,
          });
        }

        // Bulk insert the batch
        if (toInsert.length > 0) {
          try {
            await db.insert(emailContacts).values(toInsert);
            results.created += toInsert.length;
          } catch (dbErr: any) {
            // If batch insert fails, fall back to individual inserts
            for (const contact of toInsert) {
              try {
                await db.insert(emailContacts).values(contact);
                results.created++;
              } catch (individualErr: any) {
                results.errors.push({
                  row: 0,
                  email: contact.email,
                  reason: individualErr.message?.includes('unique') ? 'Duplicate — contact already exists' : 'Database insert failed',
                });
                results.skipped++;
              }
            }
          }
        }
      }

      // Log activity
      await logActivity({
        tenantId,
        userId: req.user.id,
        entityType: 'contact',
        entityId: 'bulk-import',
        entityName: 'Bulk Import',
        activityType: 'created',
        description: `Bulk imported ${results.created} contacts from CSV (${results.skipped} skipped, ${results.total} total)`,
        metadata: {
          total: results.total,
          created: results.created,
          skipped: results.skipped,
          errorCount: results.errors.length,
        },
        req,
      });

      // Only return first 50 errors to avoid huge responses
      res.json({
        ...results,
        errors: results.errors.slice(0, 50),
        hasMoreErrors: results.errors.length > 50,
      });
    } catch (error) {
      console.error('Bulk import error:', error);
      res.status(500).json({ message: 'Failed to process bulk import' });
    }
  });
});

/**
 * Auto-send birthday card when a new contact is added with a DOB matching today or 1 day prior.
 * Uses the tenant's birthday settings from /cards?tab=themes&type=birthday including
 * promo, split promo config, theme, custom message, etc.
 * Fire-and-forget — does not block the contact creation response.
 */
async function autoSendBirthdayCard(contact: any, tenantId: string) {
  try {
    const dob = contact.dateOfBirth;
    if (!dob) return;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    // Parse DOB month/day (ignore year)
    const [, dobMonth, dobDay] = dob.split('-').map(Number);
    const todayMonth = today.getMonth() + 1;
    const todayDay = today.getDate();
    const yesterdayMonth = yesterday.getMonth() + 1;
    const yesterdayDay = yesterday.getDate();

    const isToday = dobMonth === todayMonth && dobDay === todayDay;
    const isYesterday = dobMonth === yesterdayMonth && dobDay === yesterdayDay;

    if (!isToday && !isYesterday) return;

    console.log(`[AutoBirthday] DOB match for ${contact.email} (${isToday ? 'today' : 'yesterday'}) — sending birthday card`);

    // Get birthday settings for this tenant
    const settings = await db.query.birthdaySettings.findFirst({
      where: eq(birthdaySettings.tenantId, tenantId),
      with: { promotion: true },
    });

    if (!settings || !settings.enabled) {
      console.log(`[AutoBirthday] Birthday settings not found or disabled for tenant ${tenantId}`);
      return;
    }

    // Fetch company info for branding
    const company = await getCustomerEmailBusiness(tenantId);
    const companyName = company.name;
    const cardSender = birthdayCardSender(companyName, settings.splitPromotionalEmail ? null : settings.promotion?.content);

    // Skip if contact is suppressed/bounced/unsubscribed or opted out
    if (['suppressed', 'bounced', 'unsubscribed'].includes(contact.status)) {
      console.log(`[AutoBirthday] Skipping ${contact.email} — status: ${contact.status}`);
      return;
    }
    if (contact.prefCustomerEngagement === false) {
      console.log(`[AutoBirthday] Skipping ${contact.email} — opted out of Customer Engagement`);
      return;
    }

    const recipient = birthdayRecipient(contact);
    const { recipientName } = recipient;
    const birthdaySubject = birthdayCardSubject(recipient.firstName);

    // Generate unsubscribe token
    let unsubscribeToken: string | undefined;
    try {
      const token = crypto.randomBytes(24).toString('base64url');
      const created = await db.insert(unsubscribeTokens).values({
        tenantId,
        contactId: contact.id,
        token,
      }).returning();
      unsubscribeToken = created[0]?.token;
    } catch (error) {
      console.warn(`[AutoBirthday] Error generating unsubscribe token:`, error);
    }

    const { enhancedEmailService } = await import('../../emailService');
    const shouldSplitEmail = settings.splitPromotionalEmail && settings.promotion;
    const emailTheme = await prepareBirthdayTheme(tenantId, settings.emailTemplate || 'default', settings.customThemeData);

    // Resolve tenant slug once for the Terms & Conditions link on promotional content
    const tenantRow = await db.query.tenants.findFirst({
      where: eq(tenants.id, tenantId),
      columns: { slug: true },
    });
    const tenantSlug = tenantRow?.slug || '';

    const unsubUrl = unsubscribeToken
      ? `${process.env.APP_URL || 'http://localhost:5002'}/api/email/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}&type=customer_engagement`
      : undefined;

    const emailHeaders = unsubUrl ? {
      'List-Unsubscribe': `<${unsubUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    } : undefined;

    const emailMetadata = {
      type: 'birthday-card',
      contactId: contact.id,
      tenantId,
      auto: true,
      tags: ['birthday', 'auto', `tenant-${tenantId}`],
      unsubscribeToken: unsubscribeToken || 'none',
    };

    if (shouldSplitEmail) {
      // SPLIT FLOW: birthday card without promo, then promo email after 20s delay
      const htmlBirthday = renderBirthdayTemplate(settings.emailTemplate || "default", {
        ...recipient,
        message: settings.customMessage || undefined,
        brandName: companyName,
        email: contact.email,
        phone: company.phone ?? undefined,
        address: company.address ?? undefined,
        customThemeData: emailTheme,
        senderName: companyName,
        unsubscribeToken,
      });

      const birthdayResult = await enhancedEmailService.sendCustomEmail(
        contact.email,
        birthdaySubject,
        htmlBirthday,
        { tenantId, text: cardEmailText(htmlBirthday), from: cardSender.from, headers: emailHeaders, metadata: emailMetadata }
      );

      if (!birthdayResult.success) throw new Error(birthdayResult.error || 'Birthday delivery failed');

      // Log birthday card
      try {
        const emailSendId = crypto.randomUUID();
        await db.insert(emailActivity).values({
          tenantId, contactId: contact.id, activityType: 'sent',
          activityData: JSON.stringify({ type: 'birthday-card', auto: true, split: true, subject: birthdaySubject, recipient: contact.email, from: cardSender.from }),
          occurredAt: new Date(),
        });
        await db.insert(emailSends).values({
          id: emailSendId, tenantId, recipientEmail: contact.email, recipientName, senderEmail: birthdayResult.senderEmail ?? cardSender.email, senderName: cardSender.name,
          subject: birthdaySubject, emailType: 'birthday_card', provider: mailBackend().name,
          providerMessageId: typeof birthdayResult === 'string' ? birthdayResult : birthdayResult?.messageId,
          status: 'sent', contactId: contact.id, sentAt: new Date(),
        });
        await db.insert(emailContent).values({
          emailSendId, htmlContent: htmlBirthday, textContent: cardEmailText(htmlBirthday),
          metadata: JSON.stringify({ split: true, auto: true, birthdayCard: true, promotional: false }),
        });
      } catch (logError) {
        console.error(`[AutoBirthday] Failed to log birthday card:`, logError);
      }

      // Queue promotional email with 20s delay
      const safePromoTitle = sanitizeEmailHtml(settings.promotion?.title || 'Special Birthday Offer!');
      const safePromoDescription = settings.promotion?.description ? sanitizeEmailHtml(settings.promotion.description) : '';
      const rawPromoContent = sanitizeEmailHtml(settings.promotion?.content || '');
      const safePromoContent = appendPromotionTermsLink(rawPromoContent, settings.promotion || null, tenantSlug);

      const htmlPromo = designedPromotionEmail(settings.promotion, tenantSlug, recipient, companyName) ?? `
        <html><body style="margin:0;padding:0;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
          <div style="max-width:600px;margin:20px auto;padding:32px 24px;background:linear-gradient(135deg,#f7fafc 0%,#edf2f7 100%);border-radius:8px;">
            <h2 style="font-size:1.5rem;font-weight:bold;margin:0 0 16px;color:#2d3748;">${safePromoTitle}</h2>
            ${safePromoDescription ? `<p style="margin:0 0 20px;color:#4a5568;font-size:1rem;line-height:1.5;">${safePromoDescription}</p>` : ''}
            <div style="color:#2d3748;font-size:1rem;line-height:1.6;">${safePromoContent}</div>
            <hr style="margin:32px 0 16px;border:none;border-top:1px solid #e2e8f0;">
            <p style="margin:0;font-size:0.85rem;color:#a0aec0;text-align:center;">This is a special birthday promotion for valued subscribers.</p>
          </div>
        </body></html>`;

      await enqueuePromotionalEmailJob({
        tenantId, contactId: contact.id, recipientEmail: contact.email, recipientName,
        senderName: cardSender.name, promoSubject: safePromoTitle, htmlPromo,
        unsubscribeToken, promotionId: settings.promotion?.id || null, manual: false,
      }, 20000);

      console.log(`[AutoBirthday] Split flow complete for ${contact.email} — birthday card sent, promo queued`);
    } else {
      // COMBINED FLOW: birthday card with promo embedded
      const combinedPromoContent = settings.promotion?.content
        ? appendPromotionTermsLink(settings.promotion.content, settings.promotion, tenantSlug)
        : settings.promotion?.content;
      const htmlContent = renderBirthdayTemplate(settings.emailTemplate || "default", {
        ...recipient,
        message: settings.customMessage || undefined,
        brandName: companyName,
        email: contact.email,
        phone: company.phone ?? undefined,
        address: company.address ?? undefined,
        customThemeData: emailTheme,
        senderName: companyName,
        promotionContent: combinedPromoContent,
        promotionTitle: settings.promotion?.title,
        promotionDescription: settings.promotion?.description || undefined,
        unsubscribeToken,
      });

      const result = await enhancedEmailService.sendCustomEmail(
        contact.email,
        birthdaySubject,
        htmlContent,
        { tenantId, text: cardEmailText(htmlContent), from: cardSender.from, headers: emailHeaders, metadata: emailMetadata }
      );

      if (!result.success) throw new Error(result.error || 'Birthday delivery failed');

      // Log combined card
      try {
        const emailSendId = crypto.randomUUID();
        await db.insert(emailActivity).values({
          tenantId, contactId: contact.id, activityType: 'sent',
          activityData: JSON.stringify({ type: 'birthday-card', auto: true, subject: birthdaySubject, recipient: contact.email, from: cardSender.from }),
          occurredAt: new Date(),
        });
        await db.insert(emailSends).values({
          id: emailSendId, tenantId, recipientEmail: contact.email, recipientName, senderEmail: result.senderEmail ?? cardSender.email, senderName: cardSender.name,
          subject: birthdaySubject, emailType: 'birthday_card', provider: mailBackend().name,
          providerMessageId: typeof result === 'string' ? result : result?.messageId,
          status: 'sent', contactId: contact.id, promotionId: settings.promotion?.id || null, sentAt: new Date(),
        });
        await db.insert(emailContent).values({
          emailSendId, htmlContent: htmlContent, textContent: cardEmailText(htmlContent),
          metadata: JSON.stringify({ split: false, auto: true, birthdayCard: true, promotional: !!settings.promotion }),
        });
      } catch (logError) {
        console.error(`[AutoBirthday] Failed to log birthday card:`, logError);
      }

      console.log(`[AutoBirthday] Combined flow complete for ${contact.email} — birthday card sent`);
    }

    // Update contact metrics
    try {
      await db.update(emailContacts)
        .set({ emailsSent: sql`${emailContacts.emailsSent} + 1`, lastActivity: new Date(), updatedAt: new Date() })
        .where(and(
          eq(emailContacts.id, contact.id),
          eq(emailContacts.tenantId, tenantId)
        ));
    } catch (err) {
      console.error(`[AutoBirthday] Failed to update contact metrics:`, err);
    }
  } catch (error) {
    console.error(`[AutoBirthday] Failed to auto-send birthday card:`, error);
  }
}

// Update email contact
contactRoutes.put("/email-contacts/:id", authenticateToken, requireTenant, requirePermission('contacts.edit'), async (req: any, res) => {
  try {
    const { id } = req.params;
    const { email, firstName, lastName, status, birthday, address, city, state, zipCode, country, phoneNumber, dateOfBirth, preferredLanguage, shopId } = req.body;

    const contact = await db.query.emailContacts.findFirst({
      where: sql`${emailContacts.id} = ${id} AND ${emailContacts.tenantId} = ${req.user.tenantId}`,
    });

    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    const updateData: any = {
      updatedAt: new Date(),
    };

    if (email !== undefined) {
      const sanitizedEmail = sanitizeEmail(email);

      // Check if new email is already taken by another contact
      const existingContact = await db.query.emailContacts.findFirst({
        where: sql`${emailContacts.email} = ${sanitizedEmail} AND ${emailContacts.id} != ${id} AND ${emailContacts.tenantId} = ${req.user.tenantId}`,
      });

      if (existingContact) {
        return res.status(400).json({ message: 'Email already exists' });
      }

      updateData.email = sanitizedEmail;
    }

    if (firstName !== undefined) {
      updateData.firstName = firstName ? sanitizeString(firstName) : null;
    }

    if (lastName !== undefined) {
      updateData.lastName = lastName ? sanitizeString(lastName) : null;
    }

    if (status !== undefined) {
      const allowedStatuses = ['active', 'unsubscribed', 'bounced', 'pending', 'suppressed'];
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ message: `Invalid status. Must be one of: ${allowedStatuses.join(', ')}` });
      }
      updateData.status = status;
    }

    // Optional birthday update in YYYY-MM-DD format
    if (birthday !== undefined) {
      // Minimal validation: YYYY-MM-DD
      const isValid = typeof birthday === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(birthday);
      if (!isValid) {
        return res.status(400).json({ message: 'Birthday must be in YYYY-MM-DD format' });
      }
      updateData.birthday = birthday || null;
    }

    // Optional address fields
    if (address !== undefined) {
      updateData.address = address ? sanitizeString(address) : null;
    }

    if (city !== undefined) {
      updateData.city = city ? sanitizeString(city) : null;
    }

    if (state !== undefined) {
      updateData.state = state ? sanitizeString(state) : null;
    }

    if (zipCode !== undefined) {
      updateData.zipCode = zipCode ? sanitizeString(zipCode) : null;
    }

    if (country !== undefined) {
      updateData.country = country ? sanitizeString(country) : null;
    }

    // Optional phone number
    if (phoneNumber !== undefined) {
      updateData.phoneNumber = phoneNumber ? sanitizeString(phoneNumber) : null;
    }

    // Optional preferred language (must be a supported ISO 639-1 code)
    if (preferredLanguage !== undefined) {
      updateData.preferredLanguage = (preferredLanguage && preferredLanguage in LANGUAGE_NAMES) ? preferredLanguage : 'en';
    }

    // Optional date of birth in YYYY-MM-DD format
    if (dateOfBirth !== undefined) {
      if (dateOfBirth) {
        const isValidDob = typeof dateOfBirth === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth);
        if (!isValidDob) {
          return res.status(400).json({ message: 'Date of birth must be in YYYY-MM-DD format' });
        }
        // Verify it's a valid date
        const parsedDate = new Date(dateOfBirth);
        if (isNaN(parsedDate.getTime())) {
          return res.status(400).json({ message: 'Date of birth is not a valid date' });
        }
        updateData.dateOfBirth = dateOfBirth;
      } else {
        updateData.dateOfBirth = null;
      }
    }

    // Optional email preference toggles
    const prefFields = ['prefMarketing', 'prefCustomerEngagement', 'prefNewsletters', 'prefSurveysForms'] as const;
    for (const field of prefFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = Boolean(req.body[field]);
      }
    }

    // Optional shop assignment
    if (shopId !== undefined) {
      if (shopId) {
        // Verify the shop belongs to the same tenant
        const shop = await db.query.shops.findFirst({
          where: and(eq(shops.id, shopId), eq(shops.tenantId, req.user.tenantId)),
          columns: { id: true },
        });
        if (!shop) {
          return res.status(400).json({ message: 'Invalid shop' });
        }
        updateData.shopId = shopId;
      } else {
        updateData.shopId = null;
      }
    }

    const updatedContact = await db.update(emailContacts)
      .set(updateData)
      .where(sql`${emailContacts.id} = ${id} AND ${emailContacts.tenantId} = ${req.user.tenantId}`)
      .returning();

    // Compute and log changes
    const changes = computeChanges(contact, updatedContact[0], [
      'email',
      'firstName',
      'lastName',
      'status',
      'birthday',
      'address',
      'city',
      'state',
      'zipCode',
      'country',
      'phoneNumber',
      'dateOfBirth',
      'preferredLanguage',
      'prefMarketing',
      'prefCustomerEngagement',
      'prefNewsletters',
      'prefSurveysForms',
    ]);

    if (changes) {
      await logActivity({
        tenantId: req.user.tenantId,
        userId: req.user.id,
        entityType: 'contact',
        entityId: id,
        entityName: `${updatedContact[0].firstName || ''} ${updatedContact[0].lastName || ''}`.trim() || updatedContact[0].email,
        activityType: 'updated',
        description: `Contact "${updatedContact[0].email}" was updated`,
        changes,
        req,
      });
    }

    res.json(updatedContact[0]);
  } catch (error) {
    console.error('Update email contact error:', error);
    res.status(500).json({ message: 'Failed to update email contact' });
  }
});

// Delete email contact
contactRoutes.delete("/email-contacts/:id", authenticateToken, requireTenant, requirePermission('contacts.delete'), async (req: any, res) => {
  try {
    const { id } = req.params;

    const contact = await db.query.emailContacts.findFirst({
      where: sql`${emailContacts.id} = ${id} AND ${emailContacts.tenantId} = ${req.user.tenantId}`,
    });

    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    // Delete contact (this will cascade to related records)
    await db.delete(emailContacts)
      .where(sql`${emailContacts.id} = ${id} AND ${emailContacts.tenantId} = ${req.user.tenantId}`);

    // Log activity
    await logActivity({
      tenantId: req.user.tenantId,
      userId: req.user.id,
      entityType: 'contact',
      entityId: id,
      entityName: `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || '[Contact]',
      activityType: 'deleted',
      description: `Contact was deleted`,
      metadata: {
        deletedContactData: {
          // PII redacted for GDPR/CCPA compliance
          contactId: id,
          firstName: contact.firstName,
          lastName: contact.lastName,
          status: contact.status,
        },
      },
      req,
    });

    res.json({ message: 'Contact deleted successfully' });
  } catch (error) {
    console.error('Delete email contact error:', error);
    res.status(500).json({ message: 'Failed to delete email contact' });
  }
});

// Bulk delete email contacts
contactRoutes.delete("/email-contacts", authenticateToken, requireTenant, requirePermission('contacts.delete'), async (req: any, res) => {
  try {
    const { contactIds, ids } = req.body;

    // Handle both formats for backward compatibility
    const contactIdsArray = contactIds || ids;

    if (!Array.isArray(contactIdsArray) || contactIdsArray.length === 0) {
      return res.status(400).json({ message: 'Contact IDs array is required' });
    }

    // First verify all contacts belong to the current tenant
    const contactsToDelete = await db.query.emailContacts.findMany({
      where: sql`${emailContacts.id} IN (${sql.join(contactIdsArray, sql`, `)}) AND ${emailContacts.tenantId} = ${req.user.tenantId}`,
      columns: {
        id: true,
      },
    });

    if (contactsToDelete.length === 0) {
      return res.status(404).json({ message: 'No contacts found to delete' });
    }

    // Check if all requested contacts were found (to ensure no cross-tenant access)
    if (contactsToDelete.length !== contactIdsArray.length) {
      return res.status(400).json({ message: 'Some contacts not found or access denied' });
    }

    const deletedContacts = await db.delete(emailContacts)
      .where(sql`${emailContacts.id} IN (${sql.join(contactIdsArray, sql`, `)}) AND ${emailContacts.tenantId} = ${req.user.tenantId}`)
      .returning();

    // Log activity for bulk delete
    await logActivity({
      tenantId: req.user.tenantId,
      userId: req.user.id,
      entityType: 'contact',
      activityType: 'deleted',
      description: `Bulk deleted ${deletedContacts.length} contacts`,
      metadata: {
        deletedCount: deletedContacts.length,
        deletedContactIds: deletedContacts.map((c: any) => c.id),
      },
      req,
    });

    res.json({
      message: `${deletedContacts.length} contacts deleted successfully`,
      deletedCount: deletedContacts.length,
    });
  } catch (error) {
    console.error('Bulk delete email contacts error:', error);
    res.status(500).json({ message: 'Failed to delete contacts' });
  }
});

// Get contact activity
contactRoutes.get("/email-contacts/:contactId/activity", authenticateToken, requireTenant, requirePermission('contacts.view'), requirePermission('emails.view'), async (req: any, res) => {
  try {
    const { contactId } = req.params;
    const { page = 1, limit = 50, from, to } = req.query;
    const parsedPage = Math.max(1, Math.floor(Number(page)) || 1);
    const parsedLimit = Math.min(200, Math.max(1, Math.floor(Number(limit)) || 50));
    const offset = (parsedPage - 1) * parsedLimit;

    // Verify contact belongs to this tenant
    const contact = await db.query.emailContacts.findFirst({
      where: sql`${emailContacts.id} = ${contactId} AND ${emailContacts.tenantId} = ${req.user.tenantId}`,
      columns: { id: true }
    });

    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    // Build the where clause for activity filtering
    let whereClause = sql`${emailActivity.contactId} = ${contactId} AND ${emailActivity.tenantId} = ${req.user.tenantId}`;

    // Add date range filtering if provided
    if (from) {
      const fromDate = new Date(from as string);
      if (!isNaN(fromDate.getTime())) {
        whereClause = sql`${whereClause} AND ${emailActivity.occurredAt} >= ${fromDate.toISOString()}`;
      }
    }

    if (to) {
      const toDate = new Date(to as string);
      if (!isNaN(toDate.getTime())) {
        whereClause = sql`${whereClause} AND ${emailActivity.occurredAt} <= ${toDate.toISOString()}`;
      }
    }

    // Get the activity records with related data
    const activities = await db.query.emailActivity.findMany({
      where: whereClause,
      columns: {
        id: true,
        activityType: true,
        activityData: true,
        userAgent: true,
        ipAddress: true,
        webhookId: true,
        webhookData: true,
        occurredAt: true,
        createdAt: true,
      },
      with: {
        campaign: {
          columns: {
            id: true,
            name: true,
          }
        },
        newsletter: {
          columns: {
            id: true,
            title: true,
          }
        }
      },
      orderBy: sql`${emailActivity.occurredAt} DESC`,
      limit: parsedLimit,
      offset,
    });

    // Get total count for pagination
    const [totalCountResult] = await db.select({
      count: sql<number>`count(*)`,
    }).from(emailActivity).where(whereClause);

    // Transform activities for frontend consumption
    const transformedActivities = activities.map((activity: any) => ({
      id: activity.id,
      activityType: activity.activityType,
      occurredAt: activity.occurredAt,
      activityData: activity.activityData,
      userAgent: activity.userAgent,
      ipAddress: activity.ipAddress,
      webhookId: activity.webhookId,
      webhookData: activity.webhookData,
      campaign: activity.campaign,
      newsletter: activity.newsletter,
      createdAt: activity.createdAt,
    }));

    res.json({
      activities: transformedActivities,
      pagination: {
        page: parsedPage,
        limit: parsedLimit,
        total: totalCountResult.count,
        pages: Math.ceil(totalCountResult.count / parsedLimit),
      },
    });
  } catch (error) {
    console.error('Get contact activity error:', error);
    res.status(500).json({ message: 'Failed to get contact activity' });
  }
});

// Schedule a single B2C email for a contact (Send Later) - supports both JSON and multipart/form-data with attachments
contactRoutes.post("/email-contacts/:id/schedule", authenticateToken, requireTenant, requirePermission('emails.send'), requirePermission('contacts.edit'), requireTrustedOrigin, (req: any, res: any, next: any) => {
  // Only run multer for multipart/form-data requests (when attachments are present)
  const contentType = req.headers['content-type'] || '';
  if (contentType.includes('multipart/form-data')) {
    emailAttachmentUpload(req, res, (err: any) => {
      if (err) {
        return res.status(400).json({ message: handleEmailAttachmentError(err) });
      }
      next();
    });
  } else {
    next();
  }
}, async (req: any, res) => {
  try {
    const { id } = req.params;
    const { subject, html, text, date, time, timezone, scheduleAt } = req.body || {};
    const tenantId = req.user.tenantId;

    // Process attachments if present
    const uploadedFiles = (req.files as Express.Multer.File[]) || [];
    const sizeCheck = validateAttachmentSize(uploadedFiles);
    if (!sizeCheck.valid) {
      return res.status(400).json({ message: sizeCheck.error });
    }
    const contentCheck = validateAttachmentContent(uploadedFiles);
    if (!contentCheck.valid) {
      return res.status(400).json({ message: contentCheck.error });
    }
    const base64Attachments = filesToBase64Attachments(uploadedFiles);
    if (base64Attachments.length > 0) {
      console.log(`📎 [ScheduleEmail] ${base64Attachments.length} attachment(s) included, total raw size: ${uploadedFiles.reduce((s, f) => s + f.size, 0)} bytes`);
    }

    console.log(`📅 [ScheduleEmail] Starting email schedule request for contact ${id}, tenant ${tenantId}`);

    // Support both new format (date+time+timezone) and legacy format (scheduleAt)
    if (!subject || !html) {
      console.log(`📅 [ScheduleEmail] Validation failed: missing subject or html`);
      return res.status(400).json({ message: 'subject and html are required' });
    }

    if (!date && !scheduleAt) {
      console.log(`📅 [ScheduleEmail] Validation failed: missing date or scheduleAt`);
      return res.status(400).json({ message: 'date (with time and timezone) or scheduleAt is required' });
    }

    const contact = await db.query.emailContacts.findFirst({
      where: sql`${emailContacts.id} = ${id} AND ${emailContacts.tenantId} = ${req.user.tenantId}`,
    });

    if (!contact) {
      console.log(`📅 [ScheduleEmail] Contact ${id} not found`);
      return res.status(404).json({ message: 'Contact not found' });
    }

    console.log(`📅 [ScheduleEmail] Found contact: ${maskEmail(String(contact.email))}, status: ${contact.status}`);

    if (!contact.email) {
      console.log(`📅 [ScheduleEmail] Contact ${id} has no email address`);
      return res.status(400).json({ message: 'Contact email is missing' });
    }

    // Hard block: check global suppression list (bounced_emails table) — cannot be overridden
    const suppressionRecord = await db.query.bouncedEmails.findFirst({
      where: and(
        sql`LOWER(${bouncedEmails.email}) = ${String(contact.email).toLowerCase().trim()}`,
        eq(bouncedEmails.isActive, true),
      ),
    });

    if (suppressionRecord) {
      const suppressedSince = suppressionRecord.firstBouncedAt
        ? new Date(suppressionRecord.firstBouncedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
        : 'an unknown date';
      const reason = suppressionRecord.suppressionReason || suppressionRecord.bounceReason || suppressionRecord.bounceType || 'provider suppression';

      console.log(`🚫 [ScheduleEmail] Hard-blocked: email ${maskEmail(String(contact.email))} is on suppression list (type=${suppressionRecord.bounceType}, since=${suppressedSince})`);

      return res.status(403).json({
        success: false,
        message: `This email address has been suppressed since ${suppressedSince} due to: ${reason}. No outgoing communication can be scheduled for this address. The email provider has flagged this address and further sending attempts may harm your sender reputation.`,
        contactStatus: 'suppressed',
        suppressionType: suppressionRecord.bounceType,
        suppressedSince: suppressionRecord.firstBouncedAt,
        suppressionReason: reason,
        email: maskEmail(String(contact.email)),
      });
    }

    if (contact.status === 'suppressed') {
      return res.status(403).json({
        success: false,
        message: 'Cannot schedule email to suppressed contact.',
        contactStatus: contact.status,
        email: maskEmail(String(contact.email)),
      });
    }

    // Block scheduling for unsubscribed/bounced contacts unless override flags are provided
    const { allowUnsubscribed, isTransactional } = req.body || {};
    const isUnsubscribedOrBounced = contact.status === 'unsubscribed' || contact.status === 'bounced';

    if (isUnsubscribedOrBounced) {
      // SECURITY: Only allow Administrators and Owners to override unsubscribe protection
      const isAdminOrOwner = ['Administrator', 'Owner'].includes(req.user.role || '');
      const userAttemptedOverride = allowUnsubscribed === true || isTransactional === true;
      const canOverride = isAdminOrOwner && userAttemptedOverride && (await requestPermissions(req))['emails.manage_suppression'];

      if (canOverride) {
        // Audit log the override usage
        console.log(`🔓 [ScheduleEmail] Override used for ${contact.status} contact ${maskEmail(String(contact.email))} - allowUnsubscribed: ${allowUnsubscribed}, isTransactional: ${isTransactional}, userId: ${req.user.id}, role: ${req.user.role}, tenantId: ${tenantId}, timestamp: ${new Date().toISOString()}`);
      } else {
        console.log(`🚫 [ScheduleEmail] Blocked scheduling to ${contact.status} contact ${maskEmail(String(contact.email))} - override denied or not provided`);

        let errorMessage = `Cannot schedule email to ${contact.status} contact.`;
        if (userAttemptedOverride && !canOverride) {
          errorMessage += " Insufficient permissions to override unsubscribe protection.";
        } else {
          errorMessage += " Use allowUnsubscribed or isTransactional flag to override (Requires Administrator role).";
        }

        return res.status(403).json({
          success: false,
          message: errorMessage,
          contactStatus: contact.status,
          email: maskEmail(String(contact.email)),
        });
      }
    }

    // Convert date + time + timezone to UTC
    // The frontend sends raw date (YYYY-MM-DD), time (HH:MM), and IANA timezone string
    let scheduleDate: Date;

    if (date) {
      // New format: date + time + timezone → convert to UTC
      // Validate timezone is present - do not silently default
      if (!timezone) {
        console.log(`📅 [ScheduleEmail] Validation failed: timezone required when using date+time format`);
        return res.status(400).json({
          message: 'Timezone required when scheduling via date+time. Please provide a valid IANA timezone (e.g., America/New_York)'
        });
      }

      // Convert local date + time + timezone to UTC
      try {
        scheduleDate = fromZonedTime(`${date}T${time || '00:00'}:00`, timezone);
        console.log(`📅 [ScheduleEmail] Timezone conversion: ${date} ${time || '00:00'} in ${timezone} → ${scheduleDate.toISOString()} UTC`);
      } catch (tzError) {
        console.error(`📅 [ScheduleEmail] Timezone conversion failed:`, tzError);
        return res.status(400).json({ message: `Invalid timezone: ${timezone}` });
      }
    } else {
      // Legacy format: scheduleAt is already an ISO string
      scheduleDate = new Date(scheduleAt);
    }

    if (isNaN(scheduleDate.getTime())) {
      return res.status(400).json({ message: 'Invalid schedule date' });
    }
    if (scheduleDate.getTime() < Date.now() + 30 * 1000) {
      return res.status(400).json({ message: 'Schedule time must be at least 30 seconds in the future' });
    }
    if (scheduleDate.getTime() > Date.now() + SCHEDULE_CONTACT_EMAIL_MAX_DELAY_MS) {
      return res.status(400).json({ message: 'Schedule time must be within the next 30 days' });
    }

    await storage.validateEmailSending(tenantId, 1);

    // Get company info for footer label (no fallback if missing)
    const company = await db.query.companies.findFirst({
      where: eq(companies.tenantId, tenantId),
    });
    const companyName = (company?.name || '').trim();

    // Get master email design settings
    const emailDesign = await db.query.masterEmailDesign.findFirst({
      where: sql`${masterEmailDesign.tenantId} = ${tenantId}`,
    });
    console.log('📅 [ScheduleEmail] Master email design found:', emailDesign ? 'yes' : 'no (using defaults)');

    // Design settings with defaults
    const design = {
      primaryColor: emailDesign?.primaryColor || '#3B82F6',
      secondaryColor: emailDesign?.secondaryColor || '#1E40AF',
      accentColor: emailDesign?.accentColor || '#10B981',
      fontFamily: sanitizeFontFamily(emailDesign?.fontFamily),
      logoUrl: emailDesign?.logoUrl || null,
      headerText: emailDesign?.headerText || null,
      footerText: emailDesign?.footerText || (companyName ? `© ${new Date().getFullYear()} ${companyName}. All rights reserved.` : ''),
      socialLinks: null as null | {
        facebook?: string;
        twitter?: string;
        instagram?: string;
        linkedin?: string;
      },
      displayCompanyName: emailDesign?.companyName || companyName,
    };

    if (emailDesign?.socialLinks) {
      try {
        const parsed = JSON.parse(emailDesign.socialLinks);
        if (parsed && typeof parsed === 'object') {
          design.socialLinks = parsed;
        }
      } catch (e) {
        console.error('[ScheduleEmail] Failed to parse socialLinks:', e);
      }
    }

    // Build social links HTML if available
    let socialLinksHtml = '';
    if (design.socialLinks) {
      const links = [];
      const linkStyle = "color: #64748b; text-decoration: none; margin: 0 10px; font-weight: 500;";

      if (design.socialLinks.facebook && isValidHttpUrl(design.socialLinks.facebook)) {
        links.push(`<a href="${escapeHtml(design.socialLinks.facebook)}" style="${linkStyle}">Facebook</a>`);
      }
      if (design.socialLinks.twitter && isValidHttpUrl(design.socialLinks.twitter)) {
        links.push(`<a href="${escapeHtml(design.socialLinks.twitter)}" style="${linkStyle}">Twitter</a>`);
      }
      if (design.socialLinks.instagram && isValidHttpUrl(design.socialLinks.instagram)) {
        links.push(`<a href="${escapeHtml(design.socialLinks.instagram)}" style="${linkStyle}">Instagram</a>`);
      }
      if (design.socialLinks.linkedin && isValidHttpUrl(design.socialLinks.linkedin)) {
        links.push(`<a href="${escapeHtml(design.socialLinks.linkedin)}" style="${linkStyle}">LinkedIn</a>`);
      }

      if (links.length > 0) {
        socialLinksHtml = `<div style="margin-bottom: 24px;">${links.join(' | ')}</div>`;
      }
    }

    // Replace template placeholders (e.g. {{first_name}}, {{company_name}}) with actual contact data
    const resolvedHtml = replaceEmailPlaceholders(html, contact, companyName);
    const resolvedSubject = replaceEmailPlaceholders(String(subject), contact, companyName);

    // Format content as HTML using master email design (same as send-email route)
    // Sanitize user-provided HTML content to prevent XSS
    const sanitizedHtml = sanitizeEmailHtml(resolvedHtml);
    // Escape text fields to prevent XSS in display names and text content
    const safeDisplayCompanyName = escapeHtml(design.displayCompanyName || '');
    const safeHeaderText = design.headerText ? escapeHtml(design.headerText) : null;
    const safeFooterText = design.footerText ? escapeHtml(design.footerText) : null;

    const themedHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: ${design.fontFamily}; margin: 0; padding: 0; background-color: #f7fafc; -webkit-font-smoothing: antialiased;">
          <div style="max-width: 600px; margin: 0 auto; background: white;">

            <!-- Hero Header -->
            <div style="padding: 40px 32px; text-align: center; background-color: ${design.primaryColor}; color: #ffffff;">
              ${design.logoUrl ? `
                <img src="${escapeHtml(design.logoUrl)}" alt="${safeDisplayCompanyName}" style="height: 48px; width: auto; margin-bottom: 20px; object-fit: contain;" />
              ` : `
                <div style="height: 48px; width: 48px; background-color: rgba(255,255,255,0.2); border-radius: 50%; margin: 0 auto 16px auto; line-height: 48px; font-size: 20px; font-weight: bold; color: #ffffff; text-align: center;">
                  ${escapeHtml((design.displayCompanyName || 'C').charAt(0))}
                </div>
              `}
              <h1 style="margin: 0 0 10px 0; font-size: 24px; font-weight: bold; letter-spacing: -0.025em; color: #ffffff;">
                ${safeDisplayCompanyName}
              </h1>
              ${safeHeaderText ? `
                <p style="margin: 0 auto; font-size: 16px; opacity: 0.95; max-width: 400px; line-height: 1.5; color: #ffffff;">
                  ${safeHeaderText}
                </p>
              ` : ''}
            </div>

            <!-- Body Content -->
            <div style="padding: 64px 48px; min-height: 200px;">
              <div style="font-size: 16px; line-height: 1.625; color: #334155;">
                ${sanitizedHtml}
              </div>
            </div>

            <!-- Footer -->
            <div style="background-color: #f8fafc; padding: 32px; text-align: center; border-top: 1px solid #e2e8f0; color: #64748b;">

              ${socialLinksHtml}

              ${safeFooterText ? `
                <p style="margin: 0 0 16px 0; font-size: 12px; line-height: 1.5; color: #64748b;">${safeFooterText}</p>
              ` : ''}

              <div style="font-size: 12px; line-height: 1.5; color: #94a3b8;">
                <p style="margin: 0;">
                  Sent via ${safeDisplayCompanyName}
                </p>
              </div>
            </div>

          </div>
        </body>
      </html>`;

    // Schedule via Trigger.dev using the dedicated schedule-contact-email task
    try {
      const { triggerScheduleContactEmail } = await import('../../lib/trigger');
      const emailTrackingId = crypto.randomUUID();

      console.log(`📅 [ScheduleEmail] Scheduling email to ${maskEmail(String(contact.email))} for ${scheduleDate.toISOString()} (${timezone}), subject: "${resolvedSubject}"`);

      const result = await triggerScheduleContactEmail({
        to: String(contact.email),
        subject: sanitizeString(resolvedSubject) || 'No Subject',
        html: themedHtml,
        text: text ? replaceEmailPlaceholders(String(text), contact, companyName) : undefined,
        scheduledForUTC: scheduleDate.toISOString(),
        timezone: timezone,
        contactId: id,
        tenantId,
        scheduledBy: req.user.id,
        emailTrackingId,
        ...(base64Attachments.length > 0 && { attachments: base64Attachments }),
      });

      if (!result.success) {
        console.error(`❌ [ScheduleEmail] Failed to trigger schedule task: ${result.error}`);
        return res.status(503).json({ message: 'Email scheduling service unavailable', error: result.error });
      }

      console.log(`✅ [ScheduleEmail] Email scheduled successfully, runId: ${result.runId}`);

      // Create tracking records AFTER successful scheduling
      try {
        await db.insert(emailSends).values({
          id: emailTrackingId,
          tenantId,
          recipientEmail: String(contact.email),
          recipientName: contact.firstName && contact.lastName
            ? `${contact.firstName} ${contact.lastName}`
            : contact.firstName || contact.lastName || null,
          senderEmail: 'admin@zendwise.com',
          senderName: design.displayCompanyName || null,
          subject: sanitizeString(resolvedSubject) || 'No Subject',
          emailType: 'scheduled',
          provider: mailBackend().name,
          status: 'pending',
          contactId: id,
          sentAt: null,
        });

        await db.insert(emailContent).values({
          emailSendId: emailTrackingId,
          htmlContent: themedHtml,
          textContent: text ? replaceEmailPlaceholders(String(text), contact, companyName) : null,
          metadata: JSON.stringify({
            scheduledFor: scheduleDate.toISOString(),
            timezone: timezone,
            scheduledBy: req.user.id,
            runId: result.runId,
            taskLogId: result.taskLogId,
          }),
        });

        await db.insert(emailActivity).values({
          tenantId,
          contactId: id,
          activityType: 'scheduled',
          activityData: JSON.stringify({
            subject: sanitizeString(resolvedSubject) || 'No Subject',
            scheduledFor: scheduleDate.toISOString(),
            timezone,
            scheduledBy: req.user.id,
            runId: result.runId,
            taskLogId: result.taskLogId,
          }),
          occurredAt: new Date(),
        });

        console.log(`📅 [ScheduleEmail] Created tracking records: ${emailTrackingId}`);
      } catch (trackingError) {
        console.error(`⚠️ [ScheduleEmail] Failed to create tracking records:`, trackingError);
        // Email is still scheduled, just without local tracking
      }

      return res.status(201).json({
        message: 'Email scheduled via Trigger.dev',
        runId: result.runId,
        taskLogId: result.taskLogId,
        contactId: id,
        scheduleAt: scheduleDate.toISOString(),
        timezone,
      });
    } catch (fatalError) {
      console.error(`❌ [ScheduleEmail] Fatal scheduling error:`, fatalError);
      return res.status(503).json({ message: 'Email scheduling service unavailable' });
    }
  } catch (error) {
    console.error('❌ [ScheduleEmail] Schedule single contact email error:', error);
    res.status(500).json({ message: 'Failed to schedule email' });
  }
});

// Send individual email to a contact (supports both JSON and multipart/form-data with attachments)
contactRoutes.post("/email-contacts/:id/send-email", authenticateToken, requireTenant, requirePermission('contacts.edit'), requirePermission('emails.send'), (req: any, res: any, next: any) => {
  // Only run multer for multipart/form-data requests (when attachments are present)
  const contentType = req.headers['content-type'] || '';
  if (contentType.includes('multipart/form-data')) {
    emailAttachmentUpload(req, res, (err: any) => {
      if (err) {
        return res.status(400).json({ message: handleEmailAttachmentError(err) });
      }
      next();
    });
  } else {
    next();
  }
}, async (req: any, res) => {
  try {
    const { id } = req.params;
    const tenantId = req.user.tenantId;

    const { subject, content } = req.body;
    const recipientContactIds = uniqueStrings([id, ...parseStringList(req.body?.recipientContactIds)]);
    const ccEmails = uniqueStrings(parseStringList(req.body?.cc)
      .map(email => sanitizeEmail(email))
      .filter((email): email is string => Boolean(email)));

    // Process attachments if present
    const uploadedFiles = (req.files as Express.Multer.File[]) || [];
    const sizeCheck = validateAttachmentSize(uploadedFiles);
    if (!sizeCheck.valid) {
      return res.status(400).json({ message: sizeCheck.error });
    }
    const contentCheck = validateAttachmentContent(uploadedFiles);
    if (!contentCheck.valid) {
      return res.status(400).json({ message: contentCheck.error });
    }
    const base64Attachments = filesToBase64Attachments(uploadedFiles);
    if (base64Attachments.length > 0) {
      console.log(`📎 [SendEmail] ${base64Attachments.length} attachment(s) included, total raw size: ${uploadedFiles.reduce((s, f) => s + f.size, 0)} bytes`);
    }

    console.log(`📧 [SendEmail] Starting individual email send for contact ${id}, tenant ${tenantId}`);

    // Validate input
    if (!subject || !content) {
      console.log(`📧 [SendEmail] Validation failed: missing subject or content`);
      return res.status(400).json({
        message: 'Subject and content are required'
      });
    }

    if (recipientContactIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one recipient is required'
      });
    }

    const invalidCcEmail = ccEmails.find(email => !EMAIL_ADDRESS_PATTERN.test(email));
    if (invalidCcEmail) {
      return res.status(400).json({
        success: false,
        message: `Invalid CC email address: ${invalidCcEmail}`
      });
    }

    if (recipientContactIds.length > 1 && ccEmails.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'CC recipients are only supported when sending to a single contact'
      });
    }

    // Check email sending limits
    await storage.validateEmailSending(tenantId, recipientContactIds.length + ccEmails.length);

	    // Get contacts. When a shop is selected, direct sends are limited to that shop's contacts.
	    const selectedContactsWhere = req.shopId
	      ? and(
	        inArray(emailContacts.id, recipientContactIds),
	        eq(emailContacts.tenantId, tenantId),
	        eq(emailContacts.shopId, req.shopId)
	      )
	      : and(
	        inArray(emailContacts.id, recipientContactIds),
	        eq(emailContacts.tenantId, tenantId)
	      );
	    const selectedContacts = await db.query.emailContacts.findMany({
	      where: selectedContactsWhere,
	    });

    const contactById = new Map(selectedContacts.map(contact => [contact.id, contact]));
    const contacts = recipientContactIds
      .map(contactId => contactById.get(contactId))
      .filter(Boolean) as typeof selectedContacts;
    const missingContactIds = recipientContactIds.filter(contactId => !contactById.has(contactId));

	    if (missingContactIds.length > 0 || contacts.length === 0) {
	      console.log(`📧 [SendEmail] Contact lookup failed, missing: ${missingContactIds.join(', ') || id}`);
	      return res.status(404).json({
	        success: false,
	        message: missingContactIds.length > 1 ? "One or more contacts were not found" : "Contact not found"
	      });
	    }

	    let ccContacts: typeof selectedContacts = [];
	    let ccContactByEmail = new Map<string, (typeof selectedContacts)[number]>();
	    if (ccEmails.length > 0) {
	      const ccContactsWhere = req.shopId
	        ? and(
	          eq(emailContacts.tenantId, tenantId),
	          eq(emailContacts.shopId, req.shopId),
	          sql`LOWER(${emailContacts.email}) = ANY(${ccEmails})`
	        )
	        : and(
	          eq(emailContacts.tenantId, tenantId),
	          sql`LOWER(${emailContacts.email}) = ANY(${ccEmails})`
	        );

	      ccContacts = await db.query.emailContacts.findMany({
	        where: ccContactsWhere,
	      });
	      ccContactByEmail = new Map(ccContacts.map(contact => [String(contact.email).toLowerCase().trim(), contact]));
	      const missingCcEmails = ccEmails.filter(email => !ccContactByEmail.has(email.toLowerCase().trim()));

	      if (missingCcEmails.length > 0) {
	        console.log(`📧 [SendEmail] CC contact lookup failed, missing: ${missingCcEmails.map(maskEmail).join(', ')}`);
	        return res.status(400).json({
	          success: false,
	          message: 'CC recipients must be existing contacts in the current store context',
	          missingCcEmails: missingCcEmails.map(maskEmail),
	        });
	      }
	    }

	    const contact = contacts[0];
	    const recipientEmails = contacts.map(contact => String(contact.email));
	    const allContactRecipients = Array.from(
	      new Map([...contacts, ...ccContacts].map(contact => [contact.id, contact])).values()
	    );

	    console.log(`📧 [SendEmail] Found ${contacts.length} contact recipient(s): ${recipientEmails.map(email => maskEmail(email)).join(', ')}`);

	    // Hard block: check global suppression list (bounced_emails table) — cannot be overridden
	    for (const recipientContact of allContactRecipients) {
	      const suppressionRecord = await db.query.bouncedEmails.findFirst({
	        where: and(
	          sql`LOWER(${bouncedEmails.email}) = ${String(recipientContact.email).toLowerCase().trim()}`,
          eq(bouncedEmails.isActive, true),
        ),
      });

      if (suppressionRecord) {
        const suppressedSince = suppressionRecord.firstBouncedAt
          ? new Date(suppressionRecord.firstBouncedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
          : 'an unknown date';
        const reason = suppressionRecord.suppressionReason || suppressionRecord.bounceReason || suppressionRecord.bounceType || 'provider suppression';

        console.log(`🚫 [SendEmail] Hard-blocked: email ${maskEmail(String(recipientContact.email))} is on suppression list (type=${suppressionRecord.bounceType}, since=${suppressedSince})`);

        return res.status(403).json({
          success: false,
          message: `This email address has been suppressed since ${suppressedSince} due to: ${reason}. No outgoing communication can be sent to this address. The email provider has flagged this address and further sending attempts may harm your sender reputation.`,
          contactStatus: 'suppressed',
          suppressionType: suppressionRecord.bounceType,
          suppressedSince: suppressionRecord.firstBouncedAt,
          suppressionReason: reason,
          email: maskEmail(String(recipientContact.email)),
	        });
	      }
	    }

	    // Block sending for unsubscribed/bounced contacts unless override flags are provided
	    const { allowUnsubscribed, isTransactional } = req.body || {};
	    const blockedContact = allContactRecipients.find(contact => contact.status === 'unsubscribed' || contact.status === 'bounced' || contact.status === 'suppressed');

    if (blockedContact) {
      // SECURITY: Only allow Administrators and Owners to override unsubscribe protection
      const isAdminOrOwner = ['Administrator', 'Owner'].includes(req.user.role || '');
      const userAttemptedOverride = allowUnsubscribed === true || isTransactional === true;
      const canOverride = isAdminOrOwner && userAttemptedOverride && (await requestPermissions(req))['emails.manage_suppression'];

      if (canOverride) {
        // Audit log the override usage
        console.log(`🔓 [SendEmail] Override used for ${blockedContact.status} contact ${maskEmail(String(blockedContact.email))} - allowUnsubscribed: ${allowUnsubscribed}, isTransactional: ${isTransactional}, userId: ${req.user.id}, role: ${req.user.role}, tenantId: ${tenantId}, timestamp: ${new Date().toISOString()}`);
      } else {
        console.log(`🚫 [SendEmail] Blocked sending to ${blockedContact.status} contact ${maskEmail(String(blockedContact.email))} - override denied or not provided`);

        let errorMessage = `Cannot send email to ${blockedContact.status} contact.`;
        if (userAttemptedOverride && !canOverride) {
          errorMessage += " Insufficient permissions to override unsubscribe protection.";
        } else {
          errorMessage += " Use allowUnsubscribed or isTransactional flag to override (Requires Administrator role).";
        }

        return res.status(403).json({
          success: false,
          message: errorMessage,
          contactStatus: blockedContact.status,
          email: maskEmail(String(blockedContact.email)),
        });
      }
    }

    // Get tenant info for from email
    const tenant = await db.query.tenants.findFirst({
      where: eq(tenants.id, tenantId),
    });

    // Get company info for footer label (no fallback if missing)
    const company = await db.query.companies.findFirst({
      where: eq(companies.tenantId, tenantId),
    });
    const companyName = (company?.name || '').trim();

    // Get master email design settings (for display name metadata/logging)
    const emailDesign = await db.query.masterEmailDesign.findFirst({
      where: sql`${masterEmailDesign.tenantId} = ${tenantId}`,
    });
    const displayCompanyName = (emailDesign?.companyName || companyName || '').trim();

    const sender = await deliverySender(tenantId);
    const successfulSends: Array<{
      contact: typeof contacts[number];
      emailActivityId: string | null;
      providerMessageId: string | null;
      providerName: Provider;
      resolvedSubject: string;
    }> = [];

    try {
      const { sendEmailNow } = await import('../../../src/trigger/email');

      for (const recipientContact of contacts) {
        const recipientEmail = String(recipientContact.email);
        const resolvedContent = replaceEmailPlaceholders(content, recipientContact, companyName);
        const resolvedSubject = replaceEmailPlaceholders(subject, recipientContact, companyName);
        const sanitizedContent = sanitizeEmailHtml(resolvedContent.replace(/\n/g, '<br>'));
        const wrappedBodyContent = `
          <div style="padding:64px 48px;min-height:200px;">
            <div style="font-size:16px;line-height:1.625;color:#334155;">
              ${sanitizedContent}
            </div>
          </div>
        `;
        const htmlContent = await wrapNewsletterContent(tenantId, wrappedBodyContent);
        const emailSendRows: Array<typeof emailSends.$inferInsert> = [{
          id: crypto.randomUUID(),
          tenantId: tenantId,
          recipientEmail: recipientEmail,
          recipientName: `${recipientContact.firstName || ''} ${recipientContact.lastName || ''}`.trim() || recipientEmail,
          senderEmail: sender.address ?? 'admin@zendwise.com', // Default sender or configured one
	          senderName: displayCompanyName || 'Manager',
	          subject: resolvedSubject,
	          emailType: 'individual',
	          provider: mailBackend().name,
	          providerMessageId: null,
	          status: 'pending',
	          contactId: recipientContact.id,
	          shopId: recipientContact.shopId || null,
	          promotionId: null,
	          sentAt: null,
	        }];

	        if (ccEmails.length > 0) {
	          emailSendRows.push(...ccEmails.map((ccEmail) => {
	            const ccContact = ccContactByEmail.get(ccEmail.toLowerCase().trim());
	            return {
	              id: crypto.randomUUID(),
	              tenantId: tenantId,
	              recipientEmail: ccEmail,
	              recipientName: ccContact
	                ? `${ccContact.firstName || ''} ${ccContact.lastName || ''}`.trim() || ccEmail
	                : ccEmail,
	              senderEmail: sender.address ?? 'admin@zendwise.com',
	              senderName: displayCompanyName || 'Manager',
	              subject: resolvedSubject,
	              emailType: 'individual',
	              provider: mailBackend().name,
	              providerMessageId: null,
	              status: 'pending',
	              contactId: ccContact?.id || null,
	              shopId: ccContact?.shopId || null,
	              promotionId: null,
	              sentAt: null,
	            };
	          }));
	        }
        const emailSendIds = emailSendRows.map((row) => row.id as string);

        try {
          await db.insert(emailSends).values(emailSendRows);
          console.log(`📧 [SendEmail] Created pending email_sends rows for ${emailSendRows.length} recipient(s)`);
        } catch (logError) {
          console.error(`❌ [SendEmail] Refusing to send because usage logging failed:`, logError);
          return res.status(500).json({
            success: false,
            message: 'Email could not be sent because usage logging failed. Please try again later.',
            sentCount: successfulSends.length,
          });
        }

        const sendResult = await sendEmailNow({
          to: recipientEmail,
          ...(ccEmails.length > 0 && { cc: ccEmails.length === 1 ? ccEmails[0] : ccEmails }),
          subject: resolvedSubject,
          html: htmlContent,
          text: resolvedContent,
          metadata: {
            type: 'individual_contact_email',
            contactId: recipientContact.id,
            tenantId: tenantId,
            sentBy: req.user.id,
            ...(ccEmails.length > 0 && { cc: ccEmails }),
          },
          ...(base64Attachments.length > 0 && { attachments: base64Attachments }),
        }, { sender, updateTrackingStatus: false, idempotencyKey: `contact/${emailSendIds[0]}` });

        if (!sendResult.success) {
          console.error('[SendEmail] Direct send failed:', sendResult.error);
          try {
            await db.update(emailSends)
              .set({
                status: 'failed',
                updatedAt: new Date(),
              })
              .where(and(
                inArray(emailSends.id, emailSendIds),
                eq(emailSends.tenantId, tenantId)
              ));
          } catch (statusError) {
            console.error(`⚠️ [SendEmail] Failed to mark email_sends rows as failed:`, statusError);
          }
          return res.status(503).json({
            success: false,
            message: sendResult.error || 'Email server is not available. Please try again later.',
            sentCount: successfulSends.length,
            failedRecipient: maskEmail(recipientEmail),
          });
        }

        const providerMessageId = sendResult.emailId || null;
        const providerName = sendResult.provider || mailBackend().name;
        let emailActivityId: string | null = null;
        console.log(`📧 [SendEmail] Email sent directly to ${maskEmail(recipientEmail)}, provider: ${providerName}, messageId: ${providerMessageId || 'none'}`);

        try {
          const sentAt = new Date();
          await db.update(emailSends)
            .set({
              provider: providerName,
              providerMessageId,
              status: 'sent',
              sentAt,
              updatedAt: new Date(),
            })
            .where(and(
              inArray(emailSends.id, emailSendIds),
              eq(emailSends.tenantId, tenantId)
            ));
          console.log(`📧 [SendEmail] Marked ${emailSendIds.length} email_sends row(s) as sent`);
        } catch (statusError) {
          console.error(`❌ [SendEmail] Email accepted by provider but failed to finalize usage status:`, statusError);
          return res.status(500).json({
            success: false,
            message: 'Email was accepted by the provider, but usage status finalization failed. Please contact support.',
            sentCount: successfulSends.length + 1,
          });
        }

        // Keep the content so the email can be read later from the contact.
        try {
          await db.insert(emailContent).values(emailSendIds.map((emailSendId) => ({
            emailSendId,
            htmlContent,
            textContent: resolvedContent,
          })));
        } catch (contentError) {
          console.error(`⚠️ [SendEmail] Failed to save email content:`, contentError);
        }

        // Mirror to Convex for live tracking. campaignId is synthetic from the
        // primary emailSends row id so webhook events (open/click) can resolve
        // back here. Tracking failures are non-fatal.
        const primarySendId = emailSendRows[0].id as string;
        const campaignId = buildCampaignId('individual', primarySendId);
        const totalRecipients = emailSendRows.length;
        await trackEmailBatch({
          tenantId, sendType: 'individual', campaignId, totalRecipients, shopId: recipientContact.shopId || undefined,
          recipients: emailSendRows.map(row => ({
            recipientEmail: row.recipientEmail, recipientId: row.contactId || undefined,
            recipientName: row.recipientName || undefined, providerMessageId: providerMessageId || undefined,
            status: 'sent',
          })),
        });

        try {
	          const activityRows: Array<typeof emailActivity.$inferInsert> = [
	            {
	              contactId: recipientContact.id,
	              tenantId: tenantId,
	              activityType: 'sent',
	              activityData: JSON.stringify({
	                source: 'individual_send',
	                recipientType: 'to',
	                sentBy: req.user.id,
	                subject: resolvedSubject,
	                recipient: recipientEmail,
	                cc: ccEmails,
	                provider: providerName,
	                providerMessageId,
	                recipientName: `${recipientContact.firstName || ''} ${recipientContact.lastName || ''}`.trim() || undefined,
	                from: displayCompanyName || 'Manager',
	              }),
	              occurredAt: new Date(),
	            },
	            ...ccContacts.map((ccContact) => ({
	              contactId: ccContact.id,
	              tenantId: tenantId,
	              activityType: 'sent',
	              activityData: JSON.stringify({
	                source: 'individual_send',
	                recipientType: 'cc',
	                sentBy: req.user.id,
	                subject: resolvedSubject,
	                recipient: String(ccContact.email),
	                to: recipientEmail,
	                provider: providerName,
	                providerMessageId,
	                recipientName: `${ccContact.firstName || ''} ${ccContact.lastName || ''}`.trim() || undefined,
	                from: displayCompanyName || 'Manager',
	              }),
	              occurredAt: new Date(),
	            })),
	          ];
	          const [insertedActivity] = await db.insert(emailActivity).values(activityRows).returning();
	          emailActivityId = insertedActivity?.id || null;
	          console.log(`📝 [SendEmail] Logged email activity as sent for ${maskEmail(recipientEmail)}, id: ${emailActivityId}`);
	        } catch (activityLogError) {
	          console.error(`⚠️ [SendEmail] Failed to log email activity:`, activityLogError);
        }

        successfulSends.push({
          contact: recipientContact,
          emailActivityId,
          providerMessageId,
          providerName,
          resolvedSubject,
        });
      }
    } catch (sendError: any) {
      console.error('[SendEmail] Failed to send email directly:', sendError);

      return res.status(503).json({
        success: false,
        message: sendError?.message || 'Email server is not available. Please try again later.',
        sentCount: successfulSends.length,
      });
    }

    // Log to activity_logs table for user activity tracking
    try {
      await logActivity({
        tenantId: tenantId,
        userId: req.user.id,
        entityType: 'email',
        entityId: successfulSends[0]?.emailActivityId || undefined,
        entityName: `Email to ${successfulSends.length === 1 ? String(successfulSends[0].contact.email) : `${successfulSends.length} recipients`}`,
        activityType: 'sent',
        description: `Sent direct email to ${successfulSends.length === 1 ? `${successfulSends[0].contact.firstName || ''} ${successfulSends[0].contact.lastName || ''} (${successfulSends[0].contact.email})`.trim() : `${successfulSends.length} recipients`}`,
        metadata: {
	          emailActivityIds: successfulSends.map(send => send.emailActivityId).filter(Boolean),
	          contactIds: successfulSends.map(send => send.contact.id),
	          recipientEmails: successfulSends.map(send => String(send.contact.email)),
	          ccContactIds: ccContacts.map(contact => contact.id),
	          ccEmails,
	          emailSubjects: successfulSends.map(send => send.resolvedSubject),
	          providers: successfulSends.map(send => send.providerName),
          providerMessageIds: successfulSends.map(send => send.providerMessageId).filter(Boolean),
        },
        req
      });
      console.log(`📝 [SendEmail] Logged to activity_logs for user ${req.user.id}`);
    } catch (activityLogError) {
      console.error(`⚠️ [SendEmail] Failed to log to activity_logs:`, activityLogError);
    }

    // Increment emailsSent and refresh lastActivity. Provider webhooks only call
    // updateContactMetrics for delivery/open/click events, not direct sends, so this counter
    // must be bumped here to keep Engagement Statistics in sync with the activity log.
	    for (const recipientContact of allContactRecipients) {
	      await db.update(emailContacts)
	        .set({
          emailsSent: sql`COALESCE(${emailContacts.emailsSent}, 0) + 1`,
          lastActivity: new Date(),
          updatedAt: new Date()
        })
        .where(and(
          eq(emailContacts.id, recipientContact.id),
          eq(emailContacts.tenantId, tenantId)
        ));
    }

    console.log(`✅ [SendEmail] Email sent successfully for ${successfulSends.length} recipient(s), subject: "${subject}"`);

    res.json({
      success: true,
      message: "Email sent successfully",
      recipientCount: successfulSends.length,
      ccCount: ccEmails.length,
      providers: Array.from(new Set(successfulSends.map(send => send.providerName))),
      providerMessageIds: successfulSends.map(send => send.providerMessageId).filter(Boolean),
    });
  } catch (error: any) {
    console.error(`❌ [SendEmail] Send individual email error:`, error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to send email"
    });
  }
});
