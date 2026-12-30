import { acceptsBirthdays } from '@shared/emailPreferences';
import { deliverySender, getCustomerEmailSender } from '../services/senderSettings';
import { Router } from 'express';
import { db } from '../db';
import { emailActivity, emailSends, emailContent, emailContacts, masterEmailDesign, companies, bouncedEmails } from '@shared/schema';
import { authenticateInternalService, InternalServiceRequest } from '../middleware/internal-service-auth';
import crypto from 'crypto';
import { sql, eq, and, or, ne } from 'drizzle-orm';
import { prepareBirthdayOffer } from '../services/emailPreferences';
import {
  trackEmailBatch,
  buildCampaignId,
} from '../utils/convexEmailTracker';

import { recordSendStatus } from '../services/emailSendStatus';
import { composeDelivery } from './email/composeDelivery';

const router = Router();
router.use('/compose', composeDelivery);

router.post('/delivery-sender', authenticateInternalService, async (req, res) => {
  if (req.body?.action !== 'delivery-sender' || typeof req.body.tenantId !== 'string') return res.sendStatus(400);
  try {
    res.set('Cache-Control', 'no-store').json(await deliverySender(req.body.tenantId));
  } catch {
    res.status(503).json({ message: 'Sender unavailable' });
  }
});

/**
 * Internal endpoint for sending promotional emails
 * Called by Trigger.dev tasks to execute email sends with proper database logging
 */
router.post(
  '/send-promotional-email',
  authenticateInternalService,
  async (req: InternalServiceRequest, res) => {
    try {
      const {
        tenantId,
        contactId,
        recipientEmail,
        recipientName,
        promoSubject,
        htmlPromo,
        unsubscribeToken,
        promotionId,
        manual,
      } = req.body;

      // Validate required fields
      if (!tenantId || !contactId || !recipientEmail || !promoSubject || !htmlPromo) {
        return res.status(400).json({
          success: false,
          error: 'Missing required fields',
        });
      }

      console.log(`📧 [Internal API] Sending promotional email to ${recipientEmail}`);

      // Pre-send suppression check: block sending to suppressed/bounced emails
      const emailLower = recipientEmail.toLowerCase().trim();
      const suppressionEntry = await db.query.bouncedEmails.findFirst({
        where: and(
          sql`LOWER(${bouncedEmails.email}) = ${emailLower}`,
          eq(bouncedEmails.isActive, true as any),
          or(
            ne(bouncedEmails.bounceType, 'complaint'),
            and(
              eq(bouncedEmails.bounceType, 'complaint'),
              eq(bouncedEmails.sourceTenantId, tenantId)
            )
          )
        ),
      });

      if (suppressionEntry) {
        console.warn(`🚫 [Internal API] Blocked promotional email to suppressed address: ${recipientEmail} (type: ${suppressionEntry.bounceType})`);
        return res.status(200).json({
          success: false,
          blocked: true,
          reason: suppressionEntry.bounceType,
          recipientEmail,
          contactId,
        });
      }

      const message = await prepareBirthdayOffer(tenantId, contactId, recipientEmail, htmlPromo);
      if (!message) {
        return res.json({ success: false, blocked: true, reason: 'contact_preferences', recipientEmail, contactId });
      }
      const sender = await getCustomerEmailSender(tenantId);
      const wrappedHtmlPromo = message.html;

      // Import email service
      const { enhancedEmailService } = await import('../emailService');

      // Send the promotional email
      const promoResult = await enhancedEmailService.sendCustomEmail(
        recipientEmail,
        promoSubject,
        wrappedHtmlPromo,
        {
          text: message.text,
          headers: message.headers,
          tenantId,
          from: sender.from,
          replyTo: sender.replyTo,
          metadata: {
            type: 'birthday-promotion',
            contactId,
            tenantId,
            manual: !!manual,
            tags: ['birthday', ...(manual ? ['manual'] : []), 'promotion', `tenant-${tenantId}`],
            unsubscribeToken: unsubscribeToken || 'none',
          },
        }
      );

      // Check if email send was successful
      if (!promoResult.success) {
        console.error(`❌ [Internal API] Failed to send promotional email:`, {
          recipient: recipientEmail,
          contactId,
          tenantId,
          error: promoResult.error,
          providerId: promoResult.providerId,
        });

        // Log failed activity
        try {
          await db.insert(emailActivity).values({
            tenantId,
            contactId,
            activityType: 'failed',
            activityData: JSON.stringify({
              type: 'birthday-promotion',
              manual: !!manual,
              split: true,
              subject: promoSubject,
              recipient: recipientEmail,
              from: sender.from,
              error: promoResult.error,
              providerId: promoResult.providerId,
            }),
            occurredAt: new Date(),
          });
        } catch (logError) {
          console.error(`⚠️ [Internal API] Failed to log failed email activity:`, logError);
        }

        // Log failed send to email_sends table
        try {
          const emailSendId = crypto.randomUUID();
          await db.insert(emailSends).values({
            id: emailSendId,
            tenantId,
            recipientEmail,
            recipientName: recipientName || recipientEmail,
            senderEmail: promoResult.senderEmail ?? sender.fromEmail,
            senderName: sender.fromName,
            subject: promoSubject,
            emailType: 'promotional',
            provider: promoResult.providerId || 'resend',
            providerMessageId: promoResult.messageId || null,
            status: 'failed',
            contactId,
            sentAt: new Date(),
          });

          // Log email content
          await db.insert(emailContent).values({
            emailSendId,
            htmlContent: wrappedHtmlPromo,
            textContent: wrappedHtmlPromo.replace(/<[^>]*>/g, ''),
          });
        } catch (logError) {
          console.error(`⚠️ [Internal API] Failed to log to email_sends table:`, logError);
        }

        return res.status(500).json({
          success: false,
          error: promoResult.error || 'Failed to send email',
          providerId: promoResult.providerId,
        });
      }

      console.log(`✅ [Internal API] Promotional email sent successfully:`, {
        recipient: recipientEmail,
        contactId,
        messageId: promoResult.messageId,
      });

      // Log successful activity
      try {
        await db.insert(emailActivity).values({
          tenantId,
          contactId,
          activityType: 'sent',
          activityData: JSON.stringify({
            type: 'birthday-promotion',
            manual: !!manual,
            split: true,
            subject: promoSubject,
            recipient: recipientEmail,
            from: sender.from,
            messageId: promoResult.messageId,
            providerId: promoResult.providerId,
          }),
          occurredAt: new Date(),
        });
      } catch (logError) {
        console.error(`⚠️ [Internal API] Failed to log email activity:`, logError);
      }

      // Log successful send to email_sends table
      try {
        const emailSendId = crypto.randomUUID();
        await db.insert(emailSends).values({
          id: emailSendId,
          tenantId,
          recipientEmail,
          recipientName: recipientName || recipientEmail,
          senderEmail: promoResult.senderEmail ?? sender.fromEmail,
          senderName: sender.fromName,
          subject: promoSubject,
          emailType: 'promotional',
          provider: promoResult.providerId || 'resend',
          providerMessageId: promoResult.messageId || null,
          status: 'sent',
          contactId,
          sentAt: new Date(),
        });

        // Log email content
        await db.insert(emailContent).values({
          emailSendId,
          htmlContent: wrappedHtmlPromo,
          textContent: wrappedHtmlPromo.replace(/<[^>]*>/g, ''),
        });
      } catch (logError) {
        console.error(`⚠️ [Internal API] Failed to log to email_sends table:`, logError);
      }

      return res.json({
        success: true,
        messageId: promoResult.messageId,
        providerId: promoResult.providerId,
        contactId,
        recipientEmail,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('❌ [Internal API] Error sending promotional email:', errorMessage);
      return res.status(500).json({
        success: false,
        error: errorMessage,
      });
    }
  }
);

/**
 * Internal endpoint for updating email_sends record with actual provider message ID
 * Called by Trigger.dev tasks after successfully sending an email
 */
router.post(
  '/update-email-send',
  authenticateInternalService,
  async (req: InternalServiceRequest, res) => {
    try {
      let { emailTrackingId, providerMessageId, status, errorMessage } = req.body;

      // Normalize 'queued' to 'pending' to support external callers (e.g. Trigger.dev)
      if (status === 'queued') {
        status = 'pending';
      }

      const allowedStatuses = [
        'pending',
        'sent',
        'delivered',
        'bounced',
        'suppressed',
        'failed',
      ];

      if (status !== undefined && (!status || !allowedStatuses.includes(status))) {
        return res.status(400).json({
          success: false,
          error: 'Invalid status value',
          allowedStatuses,
        });
      }

      const validatedStatus = status || 'sent';

      if (!emailTrackingId) {
        return res.status(400).json({
          success: false,
          error: 'Missing required field: emailTrackingId',
        });
      }

      // Only require providerMessageId for terminal success statuses (sent, delivered)
      // 'pending' is a pre-send status update where providerMessageId doesn't exist yet
      if (!['failed', 'pending', 'suppressed'].includes(validatedStatus) && !providerMessageId) {
        return res.status(400).json({
          success: false,
          error: 'Missing required field: providerMessageId is required for sent/delivered statuses',
        });
      }

      const { scheduledForUTC, timezone, occurredAt } = req.body;
      if (occurredAt !== undefined && (typeof occurredAt !== 'string' || !Number.isFinite(Date.parse(occurredAt)))) {
        return res.status(400).json({ success: false, error: 'Invalid occurrence time' });
      }
      const result = await db.transaction(tx => recordSendStatus(tx, emailTrackingId, {
        status: validatedStatus, providerMessageId, errorMessage, scheduledForUTC, timezone,
        senderEmail: typeof req.body.senderEmail === 'string' ? req.body.senderEmail : undefined,
        provider: req.body.provider,
        occurredAt: occurredAt ? new Date(occurredAt) : undefined,
      }));
      if (!result) {
        return res.status(404).json({ success: false, error: 'Email send record not found' });
      }
      const sendRow = result.row;
      if (!result.changed) {
        return res.json({
          success: true, emailSendId: sendRow.id, providerMessageId: sendRow.providerMessageId,
          status: sendRow.status, skipped: true,
        });
      }

      const now = new Date();
      // Increment emailsSent counter on the contact when status is 'sent'
      if (validatedStatus === 'sent' && sendRow.contactId) {
        try {
          await db.update(emailContacts)
            .set({
              emailsSent: sql`COALESCE(${emailContacts.emailsSent}, 0) + 1`,
              lastActivity: now,
              updatedAt: now,
            })
            .where(and(
              eq(emailContacts.id, sendRow.contactId),
              eq(emailContacts.tenantId, sendRow.tenantId)
            ));
          console.log(`✅ [Internal API] Incremented emailsSent for contact ${sendRow.contactId}`);
        } catch (metricsUpdateError) {
          console.warn(`⚠️ [Internal API] Failed to update contact emailsSent:`, metricsUpdateError);
        }
      }

      // Mirror to Convex live tracking for individual email sends (scheduled,
      // direct-send retries, etc.). campaignId mirrors the Postgres emailSends.id
      // so webhook events resolve back here.
      if (validatedStatus === 'sent' || validatedStatus === 'failed' || validatedStatus === 'suppressed') {
        const campaignId = buildCampaignId('individual', sendRow.id);
        const trackStatus: 'sent' | 'failed' | 'suppressed' = validatedStatus;
        await trackEmailBatch({
          tenantId: sendRow.tenantId, sendType: 'individual', campaignId,
          totalRecipients: 1, shopId: sendRow.shopId || undefined,
          recipients: [{
            recipientEmail: sendRow.recipientEmail, recipientId: sendRow.contactId || undefined,
            recipientName: sendRow.recipientName || undefined, providerMessageId: providerMessageId || undefined,
            status: trackStatus, error: errorMessage ? String(errorMessage).slice(0, 500) : undefined,
          }],
        });
      }

      console.log(`✅ [Internal API] Updated email_sends record ${sendRow.id} with status ${validatedStatus}${providerMessageId ? ` and provider ID ${providerMessageId}` : ''}`);

      return res.json({
        success: true,
        emailSendId: sendRow.id,
        providerMessageId,
        status: validatedStatus,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('❌ [Internal API] Error updating email_sends:', errorMessage);
      return res.status(500).json({
        success: false,
        error: errorMessage,
      });
    }
  }
);

/**
 * Internal pre-send validation for delayed scheduled contact emails.
 * Called by Trigger.dev immediately before handing an email to the provider.
 */
router.post(
  '/validate-scheduled-contact-email',
  authenticateInternalService,
  async (req: InternalServiceRequest, res) => {
    try {
      const { tenantId, contactId, recipientEmail } = req.body || {};

      if (!tenantId || !contactId || !recipientEmail) {
        return res.status(400).json({
          success: false,
          allowed: false,
          reason: 'missing_required_fields',
        });
      }

      const normalizedRecipient = String(recipientEmail).toLowerCase().trim();
      const contact = await db.query.emailContacts.findFirst({
        where: and(
          eq(emailContacts.id, String(contactId)),
          eq(emailContacts.tenantId, String(tenantId))
        ),
        columns: { id: true, email: true, status: true, prefCustomerEngagement: true, prefBirthdays: true, birthdayUnsubscribedAt: true },
      });

      if (!contact) {
        return res.json({
          success: true,
          allowed: false,
          reason: 'contact_not_found',
        });
      }

      if (String(contact.email).toLowerCase().trim() !== normalizedRecipient) {
        return res.json({
          success: true,
          allowed: false,
          reason: 'recipient_mismatch',
          contactStatus: contact.status,
        });
      }

      if (['unsubscribed', 'bounced', 'suppressed'].includes(contact.status || '')) {
        return res.json({
          success: true,
          allowed: false,
          reason: `contact_${contact.status}`,
          contactStatus: contact.status,
        });
      }

      if (req.body.category === 'birthdays' && (contact.status !== 'active' || !acceptsBirthdays(contact))) {
        return res.json({ success: true, allowed: false, reason: 'birthday_preferences' });
      }
      if (!contact.prefCustomerEngagement && req.body.emailTrackingId) {
        const send = await db.query.emailSends.findFirst({
          where: and(eq(emailSends.id, req.body.emailTrackingId), eq(emailSends.tenantId, tenantId), eq(emailSends.contactId, contactId)),
          columns: { emailType: true },
        });
        if (send?.emailType === 'yearly_contact') {
          return res.json({ success: true, allowed: false, reason: 'contact_preferences' });
        }
      }

      const suppressionRecord = await db.query.bouncedEmails.findFirst({
        where: and(
          sql`LOWER(${bouncedEmails.email}) = ${normalizedRecipient}`,
          eq(bouncedEmails.isActive, true),
        ),
        columns: {
          bounceType: true,
          suppressionReason: true,
          bounceReason: true,
        },
      });

      if (suppressionRecord) {
        return res.json({
          success: true,
          allowed: false,
          reason: suppressionRecord.suppressionReason || suppressionRecord.bounceReason || suppressionRecord.bounceType || 'suppressed',
          contactStatus: contact.status,
          suppressionType: suppressionRecord.bounceType,
        });
      }

      return res.json({
        success: true,
        allowed: true,
        contactStatus: contact.status,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('❌ [Internal API] Error validating scheduled contact email:', errorMessage);
      return res.status(500).json({
        success: false,
        allowed: false,
        reason: 'validation_error',
      });
    }
  }
);

/**
 * Internal endpoint for fetching master email design settings for a tenant
 * Called by Trigger.dev tasks to wrap outgoing emails in the tenant's branded template
 */
router.get(
  '/email-design/:tenantId',
  authenticateInternalService,
  async (req: InternalServiceRequest, res) => {
    try {
      const { tenantId } = req.params;

      if (!tenantId) {
        return res.status(400).json({ success: false, error: 'Missing tenantId' });
      }

      // Fetch master email design
      const emailDesign = await db.query.masterEmailDesign.findFirst({
        where: sql`${masterEmailDesign.tenantId} = ${tenantId}`,
      });

      // Fetch company info for fallbacks
      const company = await db.query.companies.findFirst({
        where: eq(companies.tenantId, tenantId),
      });

      const companyName = (company?.name || '').trim();

      return res.json({
        success: true,
        design: {
          primaryColor: emailDesign?.primaryColor || '#3B82F6',
          secondaryColor: emailDesign?.secondaryColor || '#1E40AF',
          accentColor: emailDesign?.accentColor || '#10B981',
          fontFamily: emailDesign?.fontFamily || 'Arial, sans-serif',
          headerMode: emailDesign?.headerMode || 'logo',
          logoUrl: emailDesign?.logoUrl || null,
          logoSize: emailDesign?.logoSize || 'medium',
          logoAlignment: emailDesign?.logoAlignment || 'center',
          bannerUrl: emailDesign?.bannerUrl || null,
          showCompanyName: emailDesign?.showCompanyName || 'true',
          headerText: emailDesign?.headerText || null,
          footerText: emailDesign?.footerText || (companyName ? `© ${new Date().getFullYear()} ${companyName}. All rights reserved.` : ''),
          socialLinks: emailDesign?.socialLinks || null,
          companyName: emailDesign?.companyName || companyName,
        },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('❌ [Internal API] Error fetching email design:', errorMessage);
      return res.status(500).json({ success: false, error: 'Failed to fetch email design' });
    }
  }
);

/**
 * Internal endpoint for logging email activity (sent/failed) from Trigger.dev tasks
 * Called after a scheduled email is sent or fails, to update the contact timeline
 */
router.post(
  '/log-email-activity',
  authenticateInternalService,
  async (req: InternalServiceRequest, res) => {
    try {
      const { tenantId, contactId, activityType, activityData } = req.body;

      if (!tenantId || !contactId || !activityType) {
        return res.status(400).json({
          success: false,
          error: 'Missing required fields: tenantId, contactId, activityType',
        });
      }

      const allowedTypes = ['sent', 'failed', 'suppressed', 'delivered', 'bounced', 'opened', 'clicked'];
      if (!allowedTypes.includes(activityType)) {
        return res.status(400).json({
          success: false,
          error: `Invalid activityType. Allowed: ${allowedTypes.join(', ')}`,
        });
      }

      await db.insert(emailActivity).values({
        tenantId,
        contactId,
        activityType,
        activityData: typeof activityData === 'string' ? activityData : JSON.stringify(activityData),
        occurredAt: new Date(),
      });

      // Update contact's lastActivity timestamp (scoped by tenant)
      try {
        const updateResult = await db.update(emailContacts)
          .set({ lastActivity: new Date(), updatedAt: new Date() })
          .where(
            and(
              eq(emailContacts.id, contactId),
              eq(emailContacts.tenantId, tenantId)
            )
          )
          .returning({ id: emailContacts.id });

        // Validate that the contact was actually updated
        if (updateResult.length === 0) {
          console.warn(
            `⚠️ [Internal API] Contact update failed - no rows updated. ` +
            `Contact ${contactId} may not exist or does not belong to tenant ${tenantId}`
          );
        }
      } catch (contactUpdateError) {
        console.warn(`⚠️ [Internal API] Failed to update contact lastActivity:`, contactUpdateError);
      }

      console.log(`✅ [Internal API] Logged email_activity: ${activityType} for contact ${contactId}`);

      return res.json({ success: true, activityType, contactId });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('❌ [Internal API] Error logging email activity:', errorMessage);
      return res.status(500).json({ success: false, error: 'Failed to log email activity' });
    }
  }
);

export default router;
