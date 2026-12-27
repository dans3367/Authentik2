import { Router } from 'express';
import { db } from '../db';
import { sql } from 'drizzle-orm';
import { emailSenders, emailSends, bouncedEmails, emailContacts, emailEvents, emailActivity } from '@shared/schema';
import { authenticateToken, requireTenant, requireRole } from '../middleware/auth-middleware';
import { createHash, createHmac, timingSafeEqual } from 'crypto';
import { isAwsSnsUrl, verifySnsMessage } from '../utils/snsVerify';
import { recordSendStatus } from '../services/emailSendStatus';
import { getConvexClient, internal } from '../utils/convexClient';

export const webhookRoutes = Router();

// Resend webhook endpoint
webhookRoutes.get("/resend", async (req, res) => {
  try {
    res.setHeader('Content-Type', 'text/plain');
    res.send('Systems all good');
  } catch (error) {
    console.error('Resend webhook GET error:', error);
    res.status(500).send('System error');
  }
});

// Test webhook endpoint for testing email events
webhookRoutes.post("/test/webhook-event", authenticateToken, requireTenant, requireRole('Owner'), async (req: any, res) => {
  try {
    const { email_id, eventType, metadata } = req.body;

    if (!email_id || !eventType) {
      return res.status(400).json({ message: 'email_id and eventType are required' });
    }

    // Create test webhook data based on the event type
    const testWebhookData = {
      email_id,
      metadata,
      id: `test-webhook-${Date.now()}`,
      timestamp: new Date().toISOString(),
      user_agent: req.get('User-Agent'),
      ip_address: req.ip,
    };

    // Process the webhook event using our existing handlers
    let handlerResult = null;
    switch (eventType) {
      case 'sent':
        handlerResult = await handleEmailSent(testWebhookData, req.user.tenantId);
        break;
      case 'delivered':
        handlerResult = await handleEmailDelivered(testWebhookData, req.user.tenantId);
        break;
      case 'opened':
        handlerResult = await handleEmailOpened(testWebhookData, req.user.tenantId);
        break;
      case 'clicked':
        handlerResult = await handleEmailClicked(testWebhookData, req.user.tenantId);
        break;
      default:
        return res.status(400).json({ message: 'Invalid eventType. Supported: sent, delivered, opened, clicked' });
    }

    res.json({
      message: `Test webhook ${eventType} event processed successfully`,
      received: {
        email_id,
        eventType,
        metadata,
      },
    });
  } catch (error) {
    console.error('Test webhook event error:', error);
    res.status(500).json({ message: 'Failed to process test webhook event' });
  }
});

// Test webhook open endpoint (keeping for backward compatibility)
webhookRoutes.post("/test/webhook-open", authenticateToken, requireTenant, requireRole('Owner'), async (req: any, res) => {
  try {
    const { email, newsletterId, timestamp } = req.body;

    if (!email || !newsletterId) {
      return res.status(400).json({ message: 'Email and newsletterId are required' });
    }

    // Log the webhook event
    console.log('Webhook open event received:', {
      email,
      newsletterId,
      timestamp: timestamp || new Date().toISOString(),
      userAgent: req.get('User-Agent'),
      ip: req.ip,
    });

    // Here you would typically:
    // 1. Update email tracking statistics
    // 2. Update contact engagement metrics
    // 3. Trigger any follow-up actions

    res.json({
      message: 'Webhook open event processed successfully',
      received: {
        email,
        newsletterId,
        timestamp: timestamp || new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Test webhook open error:', error);
    res.status(500).json({ message: 'Failed to process webhook open event' });
  }
});

// Resend webhook endpoint (POST)
// Resend uses the Svix standard: svix-id, svix-timestamp, svix-signature headers
// with a whsec_<base64> secret format.
webhookRoutes.post("/resend", async (req, res) => {
  try {
    const svixId = req.headers['svix-id'] as string;
    const svixTimestamp = req.headers['svix-timestamp'] as string;
    const svixSignature = req.headers['svix-signature'] as string;
    const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error('RESEND_WEBHOOK_SECRET not configured');
      return res.status(500).json({ message: 'Webhook secret not configured' });
    }

    // All three Svix headers are required — reject requests missing any of them
    if (!svixId || !svixTimestamp || !svixSignature) {
      console.warn('Resend webhook rejected: missing required Svix signature headers');
      return res.status(401).json({ message: 'Missing signature headers' });
    }

    // Reject timestamps older than 5 minutes to prevent replay attacks
    const now = Math.floor(Date.now() / 1000);
    const ts = parseInt(svixTimestamp, 10);
    if (isNaN(ts) || Math.abs(now - ts) > 300) {
      console.warn('Resend webhook rejected: timestamp out of range', { svixTimestamp, now, diff: Math.abs(now - ts) });
      return res.status(401).json({ message: 'Timestamp too old' });
    }

    // Svix secret is base64-encoded after the "whsec_" prefix
    if (!webhookSecret.startsWith('whsec_')) {
      console.error('RESEND_WEBHOOK_SECRET has invalid format (expected whsec_<base64>)');
      return res.status(500).json({ message: 'Webhook secret misconfigured' });
    }
    const secretBuffer = Buffer.from(webhookSecret.slice(6), 'base64');

    // Svix signs: "${svix-id}.${svix-timestamp}.${body}"
    const rawBody = JSON.stringify(req.body);
    const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`;
    const expectedSignature = createHmac('sha256', secretBuffer)
      .update(signedContent)
      .digest('base64');

    // svix-signature header can contain multiple signatures: "v1,<base64> v1,<base64>"
    const signatures = svixSignature.split(' ');
    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    const isValid = signatures.some((sig) => {
      const parts = sig.split(',');
      if (parts.length !== 2 || parts[0] !== 'v1') return false;
      const candidateBuf = Buffer.from(parts[1], 'utf8');
      if (candidateBuf.length !== expectedBuf.length) return false;
      return timingSafeEqual(candidateBuf, expectedBuf);
    });

    if (!isValid) {
      console.error('Resend webhook rejected: invalid signature');
      return res.status(401).json({ message: 'Invalid signature' });
    }

    const event = req.body;

    // Extract newsletter tracking tags from webhook data for correlation
    const newsletterTags = event.data ? extractNewsletterTags(event.data) : null;

    console.log('Resend webhook event received:', {
      type: event.type,
      data: event.data,
      ...(newsletterTags && { newsletterTags }),
      timestamp: new Date().toISOString(),
    });

    // Acknowledge only after durable ingestion or retry scheduling. On failure the provider retries.
    const client = getConvexClient();
    if (client) await client.action(internal.webhookHandlers.handleResendWebhook, {
      payload: event, eventId: svixId,
    });

    // Handle different event types (SQL updates)
    switch (event.type) {
      case 'email.sent':
        await handleEmailSent(event.data);
        break;
      case 'email.delivered':
        await handleEmailDelivered(event.data);
        break;
      case 'email.bounced':
        await handleEmailBounced(event.data);
        break;
      case 'email.complained':
        await handleEmailComplained(event.data);
        break;
      case 'email.opened':
        await handleEmailOpened(event.data);
        break;
      case 'email.clicked':
        await handleEmailClicked(event.data);
        break;
      case 'email.suppressed':
        await handleEmailSuppressed(event.data);
        break;
      default:
        console.log(`Unhandled Resend event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Resend webhook error:', error);
    res.status(500).json({ message: 'Webhook processing failed' });
  }
});

// Postmark webhook endpoint
webhookRoutes.post("/postmark", async (req, res) => {
  try {
    const signature = req.headers['x-postmark-signature'] as string;
    const webhookSecret = process.env.POSTMARK_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error('POSTMARK_WEBHOOK_SECRET not configured');
      return res.status(500).json({ message: 'Webhook secret not configured' });
    }

    // Signature header is required — reject requests that omit it
    if (!signature) {
      console.warn('Postmark webhook rejected: missing x-postmark-signature header');
      return res.status(401).json({ message: 'Missing signature header' });
    }

    // Verify webhook signature using constant-time comparison
    const expectedSignature = createHmac('sha256', webhookSecret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
      console.error('Postmark webhook rejected: invalid signature');
      return res.status(401).json({ message: 'Invalid signature' });
    }

    const event = req.body;

    console.log('Postmark webhook event received:', {
      type: event.RecordType,
      data: event,
      timestamp: new Date().toISOString(),
    });

    // Acknowledge only after durable ingestion or retry scheduling. On failure the provider retries.
    const client = getConvexClient();
    if (client) await client.action(internal.webhookHandlers.handlePostmarkWebhook, {
      payload: event, eventId: createHash('sha256').update(JSON.stringify(event)).digest('hex'),
    });

    // Handle different event types (SQL updates)
    switch (event.RecordType) {
      case 'Sent':
        await handleEmailSent(event);
        break;
      case 'Delivery':
      case 'Delivered':
        await handleEmailDelivered(event);
        break;
      case 'Bounce':
        await handleEmailBounced(event);
        break;
      case 'SpamComplaint':
        await handleEmailComplained(event);
        break;
      case 'Open':
        await handleEmailOpened(event);
        break;
      case 'Click':
        await handleEmailClicked(event);
        break;
      default:
        console.log(`Unhandled Postmark event type: ${event.RecordType}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Postmark webhook error:', error);
    res.status(500).json({ message: 'Webhook processing failed' });
  }
});

// AhaSend webhook endpoint
webhookRoutes.post("/ahasend", async (req, res) => {
  try {
    const webhookId = req.headers['webhook-id'] as string;
    const webhookTimestamp = req.headers['webhook-timestamp'] as string;
    const webhookSignature = req.headers['webhook-signature'] as string;
    const webhookSecret = process.env.AHASEND_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error('AHASEND_WEBHOOK_SECRET not configured');
      return res.status(500).json({ message: 'Webhook secret not configured' });
    }

    // All Standard Webhooks headers are required
    if (!webhookId || !webhookTimestamp || !webhookSignature) {
      console.warn('AhaSend webhook rejected: missing required Standard Webhooks headers');
      return res.status(401).json({ message: 'Missing webhook headers' });
    }

    // Reject timestamps older than 5 minutes to prevent replay attacks
    const ahasendNow = Math.floor(Date.now() / 1000);
    const ahasendTs = parseInt(webhookTimestamp, 10);
    if (isNaN(ahasendTs) || Math.abs(ahasendNow - ahasendTs) > 300) {
      console.warn('AhaSend webhook rejected: timestamp out of range', { webhookTimestamp, now: ahasendNow, diff: Math.abs(ahasendNow - ahasendTs) });
      return res.status(401).json({ message: 'Timestamp too old' });
    }

    // Verify Standard Webhooks HMAC signature
    // Standard Webhooks: sign "${webhook-id}.${webhook-timestamp}.${body}"
    const secretBase64 = webhookSecret.startsWith('whsec_') || webhookSecret.startsWith('aha-whsec-')
      ? webhookSecret.replace(/^(whsec_|aha-whsec-)/, '')
      : webhookSecret;
    const secretBuffer = Buffer.from(secretBase64, 'base64');
    const signedContent = `${webhookId}.${webhookTimestamp}.${JSON.stringify(req.body)}`;
    const ahasendExpected = createHmac('sha256', secretBuffer)
      .update(signedContent)
      .digest('base64');

    const signatures = webhookSignature.split(' ');
    const ahasendExpectedBuf = Buffer.from(ahasendExpected, 'utf8');
    const isValid = signatures.some((sig) => {
      const parts = sig.split(',');
      if (parts.length !== 2 || parts[0] !== 'v1') return false;
      const candidateBuf = Buffer.from(parts[1], 'utf8');
      if (candidateBuf.length !== ahasendExpectedBuf.length) return false;
      return timingSafeEqual(candidateBuf, ahasendExpectedBuf);
    });

    if (!isValid) {
      console.error('AhaSend webhook rejected: invalid signature');
      return res.status(401).json({ message: 'Invalid signature' });
    }

    const event = req.body;

    // AhaSend event lifecycle:
    //   message.reception  → AhaSend received & queued (maps to "sent")
    //   message.delivered   → Recipient mail server accepted (maps to "delivered")
    //   message.opened      → Recipient opened (requires open tracking enabled in AhaSend)
    //   message.clicked     → Recipient clicked a link
    // Note: AhaSend has NO separate "sent to recipient server" event.
    // For delivered/opened/clicked we fire a synthetic "sent" first to ensure
    // correct Queued → Sent → Delivered → Opened ordering.
    const ahasendEventTypeMap: Record<string, string> = {
      'message.reception': 'sent',
      'message.delivered': 'delivered',
      'message.opened': 'opened',
      'message.clicked': 'clicked',
      'message.bounced': 'bounced',
      'message.failed': 'failed',
      'message.suppressed': 'suppressed',
      'message.deferred': 'deferred',
      'message.transient_error': 'deferred',
      'suppression.created': 'suppressed',
    };

    const normalisedType = ahasendEventTypeMap[event.type];

    console.log('AhaSend webhook event received:', {
      type: event.type,
      normalisedType,
      recipient: event.data?.recipient,
      id: event.data?.id,
      timestamp: new Date().toISOString(),
    });

    // Acknowledge only after durable ingestion or retry scheduling. On failure the provider retries.
    const client = getConvexClient();
    if (client) await client.action(internal.webhookHandlers.handleAhaSendWebhook, {
      payload: event, eventId: webhookId,
    });

    // Handle SQL updates using existing handlers with normalized AhaSend data
    if (normalisedType && normalisedType !== 'deferred' && event.data) {
      // Normalize AhaSend data to match the format expected by existing handlers
      const normalizedData = {
        ...event.data,
        to: event.data.recipient ? [event.data.recipient] : [],
        email_id: event.data.id,
      };

      // For delivered/opened/clicked: fire synthetic "sent" first to ensure ordering
      if (normalisedType === 'delivered' || normalisedType === 'opened' || normalisedType === 'clicked') {
        await handleEmailSent(normalizedData);
      }

      switch (normalisedType) {
        case 'sent':
          await handleEmailSent(normalizedData);
          break;
        case 'delivered':
          await handleEmailDelivered(normalizedData);
          break;
        case 'bounced':
          await handleEmailBounced(normalizedData);
          break;
        case 'opened':
          await handleEmailOpened(normalizedData);
          break;
        case 'clicked':
          await handleEmailClicked(normalizedData);
          break;
        case 'suppressed':
          await handleEmailSuppressed(normalizedData);
          break;
        case 'failed':
          await handleEmailBounced(normalizedData);
          break;
        default:
          console.log(`Unhandled AhaSend event type: ${event.type}`);
      }
    }

    res.json({ received: true });
  } catch (error) {
    console.error('AhaSend webhook error:', error);
    res.status(500).json({ message: 'Webhook processing failed' });
  }
});

// Amazon SES webhook endpoint (events delivered via Amazon SNS)
webhookRoutes.post("/ses", async (req, res) => {
  try {
    const messageType = req.headers['x-amz-sns-message-type'] as string;
    const contentType = req.headers['content-type'] as string;

    console.log(`📨 [SES/SNS] Incoming POST — SNS-Type: ${messageType || 'none'}, Content-Type: ${contentType}, body type: ${typeof req.body}, body length: ${typeof req.body === 'string' ? req.body.length : JSON.stringify(req.body || {}).length}`);

    // AWS SNS sends Content-Type: text/plain, so body may be a raw string
    let snsMessage: any;
    if (typeof req.body === 'string') {
      try {
        snsMessage = JSON.parse(req.body);
        console.log('[SES/SNS] Parsed text/plain body as JSON successfully');
      } catch (parseErr) {
        console.error('[SES/SNS] ❌ Failed to parse SNS text body as JSON:', parseErr);
        console.error('[SES/SNS] Raw body (first 500 chars):', typeof req.body === 'string' ? req.body.substring(0, 500) : req.body);
        return res.status(400).json({ message: 'Invalid JSON in SNS request body' });
      }
    } else {
      snsMessage = req.body;
    }

    if (!snsMessage || typeof snsMessage !== 'object') {
      console.error(`[SES/SNS] ❌ Empty or non-object body after parsing. Content-Type: ${contentType}, typeof: ${typeof snsMessage}`);
      return res.status(400).json({ message: 'Empty or invalid SNS request body' });
    }

    console.log(`[SES/SNS] SNS message keys: ${Object.keys(snsMessage).join(', ')}`);

    // Reject anything not signed by AWS SNS (and, if SES_SNS_TOPIC_ARNS is set,
    // not from an allowed topic). The header must agree with the signed Type.
    if (snsMessage.Type !== messageType || !(await verifySnsMessage(snsMessage))) {
      console.warn(`[SES/SNS] 🚫 Rejected unverified SNS message (type: ${messageType || 'none'}, topic: ${snsMessage.TopicArn || 'none'})`);
      return res.status(403).json({ message: 'Invalid SNS signature' });
    }

    // Handle SNS Subscription Confirmation
    if (messageType === 'SubscriptionConfirmation') {
      const subscribeUrl = snsMessage.SubscribeURL;
      console.log(`[SES/SNS] 🔗 SubscriptionConfirmation received. TopicArn: ${snsMessage.TopicArn}, SubscribeURL present: ${!!subscribeUrl}`);
      if (isAwsSnsUrl(subscribeUrl)) {
        try {
          await fetch(subscribeUrl, { redirect: 'error', signal: AbortSignal.timeout(5000) });
          console.log('[SES/SNS] ✅ SNS subscription confirmed successfully');
        } catch (err) {
          console.error('[SES/SNS] ❌ Failed to confirm SNS subscription:', err);
        }
      }
      return res.json({ confirmed: true });
    }

    // Handle SNS Notification (actual SES event)
    if (messageType !== 'Notification') {
      console.log(`[SES/SNS] ⚠️ Unhandled SNS message type: ${messageType}`);
      return res.json({ received: true });
    }

    // Parse the SES event from the SNS Message field
    let sesEvent: any;
    try {
      sesEvent = typeof snsMessage.Message === 'string'
        ? JSON.parse(snsMessage.Message)
        : snsMessage.Message;
    } catch (err) {
      console.error('[SES/SNS] ❌ Error parsing SES event from SNS Message field:', err);
      console.error('[SES/SNS] Raw Message (first 500 chars):', typeof snsMessage.Message === 'string' ? snsMessage.Message.substring(0, 500) : snsMessage.Message);
      return res.status(400).json({ message: 'Invalid SES event in SNS message' });
    }

    // SES event type mapping
    const sesEventTypeMap: Record<string, string> = {
      Send: 'sent',
      Delivery: 'delivered',
      Bounce: 'bounced',
      Complaint: 'complained',
      Open: 'opened',
      Click: 'clicked',
      Reject: 'suppressed',
    };

    const sesNotificationType = sesEvent.eventType || sesEvent.notificationType;
    const normalisedType = sesEventTypeMap[sesNotificationType];

    // Extract recipient early for logging
    const mail = sesEvent.mail || {};
    // Match our reserved SES tag to the server-side binding. Never accept an
    // application account id from an arbitrary user-supplied message tag.
    const customerTopic = process.env.SES_CUSTOMER_SNS_TOPIC_ARN;
    const tenantTag = mail.tags?.zw_tenant;
    let customerId: string | undefined;
    if (tenantTag || (customerTopic && snsMessage.TopicArn === customerTopic)) {
      if (snsMessage.TopicArn !== customerTopic || !Array.isArray(tenantTag) ||
          tenantTag.length !== 1 || typeof tenantTag[0] !== "string") {
        return res.status(403).json({ message: "Untrusted customer event" });
      }
      const [sender] = await db.select({ tenantId: emailSenders.tenantId }).from(emailSenders)
        .where(sql`${emailSenders.sesTenant} = ${tenantTag[0]}`);
      if (!sender) return res.json({ received: true, ignored: true });
      customerId = sender.tenantId;
    }
    let recipientEmail: string | undefined;
    if (sesEvent.bounce) {
      recipientEmail = sesEvent.bounce.bouncedRecipients?.[0]?.emailAddress;
    } else if (sesEvent.complaint) {
      recipientEmail = sesEvent.complaint.complainedRecipients?.[0]?.emailAddress;
    } else if (sesEvent.delivery) {
      recipientEmail = sesEvent.delivery.recipients?.[0];
    } else {
      recipientEmail = mail.destination?.[0];
    }

    console.log(`[SES/SNS] 📧 Event: ${sesNotificationType} → ${normalisedType || 'UNMAPPED'} | messageId: ${mail.messageId || 'none'} | recipient: ${recipientEmail || 'unknown'} | destination: ${JSON.stringify(mail.destination || [])}`);

    if (!normalisedType) {
      console.log(`[SES/SNS] ⚠️ Unmapped SES event type: ${sesNotificationType}. SES event keys: ${Object.keys(sesEvent).join(', ')}`);
    }

    // Acknowledge only after durable ingestion or retry scheduling. On failure the provider retries.
    const client = getConvexClient();
    if (client) await client.action(internal.webhookHandlers.handleSESWebhook, {
      payload: sesEvent, eventId: snsMessage.MessageId,
    });

    // Handle SQL updates using existing handlers with normalized SES data
    if (normalisedType && sesEvent.mail) {
      // Normalise data to match the format expected by existing handleEmail* functions
      const normalizedData = {
        email_id: mail.messageId,
        to: recipientEmail ? [recipientEmail] : mail.destination || [],
        email: recipientEmail || mail.destination?.[0],
        tags: mail.tags || {},
        // Bounce/complaint details
        reason: sesEvent.bounce?.bounceType || sesEvent.complaint?.complaintFeedbackType,
        description: sesEvent.bounce?.bouncedRecipients?.[0]?.diagnosticCode ||
          sesEvent.delivery?.smtpResponse || '',
      };

      console.log(`[SES/SNS] 🔄 Dispatching to handler: handle${normalisedType.charAt(0).toUpperCase() + normalisedType.slice(1)}() with email_id: ${normalizedData.email_id}, recipient: ${normalizedData.email}`);

      switch (normalisedType) {
        case 'sent':
          await handleEmailSent(normalizedData, customerId);
          break;
        case 'delivered':
          await handleEmailDelivered(normalizedData, customerId);
          break;
        case 'bounced':
          await handleEmailBounced(normalizedData, customerId);
          break;
        case 'complained':
          await handleEmailComplained(normalizedData, customerId);
          break;
        case 'opened':
          await handleEmailOpened(normalizedData, customerId);
          break;
        case 'clicked':
          await handleEmailClicked(normalizedData, customerId);
          break;
        case 'suppressed':
          await handleEmailSuppressed(normalizedData, customerId);
          break;
        default:
          console.log(`[SES/SNS] ⚠️ No handler for normalised type: ${normalisedType}`);
      }

      console.log(`[SES/SNS] ✅ SQL handler completed for ${normalisedType} event`);
    } else {
      console.log(`[SES/SNS] ⚠️ Skipping SQL update — normalisedType: ${normalisedType}, has mail: ${!!sesEvent.mail}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('[SES/SNS] ❌ Unhandled error in SES webhook:', error);
    res.status(500).json({ message: 'Webhook processing failed' });
  }
});

// Helper functions for webhook event handling
async function handleEmailSent(data: any, tenantId?: string) {
  try {
    const nlTags = extractNewsletterTags(data);
    console.log('Email sent event:', { providerMessageId: data.email_id || data.id, ...(nlTags && { newsletterTags: nlTags }) });

    // Extract provider_message_id from webhook data
    const providerMessageId = extractProviderMessageId(data);
    if (!providerMessageId) {
      console.error('Could not extract provider_message_id from webhook data');
      return;
    }

    console.log(`Processing sent event for provider_message_id: ${providerMessageId}`, nlTags ? `[trackingId=${nlTags.trackingId}]` : '');

    // Find the email_sends record
    const emailSend = await findEmailSendByProviderId(providerMessageId, tenantId);
    if (!emailSend) {
      console.log(`Email send record not found for provider_message_id: ${providerMessageId}`);
      return;
    }

    // The worker or Convex reconciliation may already have applied this event.
    const result = await db.transaction(tx => recordSendStatus(tx, emailSend.id, {
      status: 'sent', providerMessageId,
    }));
    if (!result?.changed) return;

    // Create email_events record
    await createEmailEvent(emailSend.id, data, 'sent');

    // Update contact metrics if contact is linked
    if (emailSend.contactId) {
      await updateContactMetrics(emailSend.contactId, 'sent', emailSend.tenantId);
    }



    console.log(`Successfully processed sent event for email_send: ${emailSend.id}`);
  } catch (error) {
    console.error('Error handling email sent event:', error);
  }
}

async function handleEmailDelivered(data: any, tenantId?: string) {
  try {
    const nlTags = extractNewsletterTags(data);
    console.log('Email delivered event:', { providerMessageId: data.email_id || data.id, ...(nlTags && { newsletterTags: nlTags }) });

    // Extract provider_message_id from webhook data
    const providerMessageId = extractProviderMessageId(data);
    if (!providerMessageId) {
      console.error('Could not extract provider_message_id from webhook data');
      return;
    }

    console.log(`Processing delivered event for provider_message_id: ${providerMessageId}`, nlTags ? `[trackingId=${nlTags.trackingId}]` : '');

    // Find the email_sends record
    const emailSend = await findEmailSendByProviderId(providerMessageId, tenantId);
    if (!emailSend) {
      console.log(`Email send record not found for provider_message_id: ${providerMessageId}`);
      return;
    }

    // The worker or Convex reconciliation may already have applied this event.
    const result = await db.transaction(tx => recordSendStatus(tx, emailSend.id, {
      status: 'delivered', providerMessageId,
    }));
    if (!result?.changed) return;

    // Create email_events record
    await createEmailEvent(emailSend.id, data, 'delivered');

    // Update contact metrics if contact is linked
    if (emailSend.contactId) {
      await updateContactMetrics(emailSend.contactId, 'delivered', emailSend.tenantId);
    }



    console.log(`Successfully processed delivered event for email_send: ${emailSend.id}`);
  } catch (error) {
    console.error('Error handling email delivered event:', error);
  }
}

// Temporary failures (full mailbox, greylisting, auto-replies) as named by SES and Postmark.
// These must not land on the global suppression list.
const TEMPORARY_BOUNCE_TYPES = new Set([
  'transient', 'undetermined', 'soft', 'softbounce', 'dnserror', 'autoresponder',
]);

async function handleEmailBounced(data: any, tenantId?: string) {
  try {
    const nlTags = extractNewsletterTags(data);
    console.log('Email bounced event:', { providerMessageId: data.email_id || data.id, ...(nlTags && { newsletterTags: nlTags }) });

    // Extract provider_message_id from webhook data
    const providerMessageId = extractProviderMessageId(data);
    const email = data.email || data.Email;
    const reason = data.reason || data.Type || 'bounce';
    const description = data.description || data.Description || 'Email bounced';
    let sourceTenantId: string | null = tenantId ?? null;

    // Update email_sends if we have provider_message_id
    if (providerMessageId) {
      const emailSend = await findEmailSendByProviderId(providerMessageId, tenantId);
      if (emailSend) {
        sourceTenantId = emailSend.tenantId || null;

        await db.update(emailSends)
          .set({
            status: 'bounced',
            errorMessage: description,
            updatedAt: new Date(),
          })
          .where(sql`${emailSends.id} = ${emailSend.id} AND ${emailSends.tenantId} = ${emailSend.tenantId}`);

        // Create email_events record
        await createEmailEvent(emailSend.id, data, 'bounced');



        console.log(`Updated email_send ${emailSend.id} as bounced`);
      }
    }

    // Add permanent bounces to the bounced emails table
    if (email && !TEMPORARY_BOUNCE_TYPES.has(String(reason).toLowerCase())) {
      const emailLower = email.toLowerCase().trim();

      // Check if already exists
      const existingBounce = await db.query.bouncedEmails.findFirst({
        where: sql`LOWER(${bouncedEmails.email}) = ${emailLower}`,
      });

      if (!existingBounce) {
        await db.insert(bouncedEmails).values({
          email: emailLower,
          bounceType: 'hard',
          bounceReason: description,
          firstBouncedAt: new Date(),
          lastBouncedAt: new Date(),
          sourceTenantId,
          suppressionReason: reason,
        });
        console.log(`Added bounced email: ${emailLower}`);
      }
    }
  } catch (error) {
    console.error('Error handling email bounced event:', error);
  }
}

async function handleEmailComplained(data: any, tenantId?: string) {
  try {
    const nlTags = extractNewsletterTags(data);
    console.log('Email complained event:', { providerMessageId: data.email_id || data.id, ...(nlTags && { newsletterTags: nlTags }) });

    // Extract provider_message_id from webhook data
    const providerMessageId = extractProviderMessageId(data);
    const email = data.email || data.Email;
    const reason = 'spam_complaint';
    const description = 'Spam complaint received';

    // Derive tenantId from the originating email_send record
    let sourceTenantId: string | null = tenantId ?? null;

    // Update email_sends if we have provider_message_id
    if (providerMessageId) {
      const emailSend = await findEmailSendByProviderId(providerMessageId, tenantId);
      if (emailSend) {
        sourceTenantId = emailSend.tenantId || null;

        // Create email_events record
        await createEmailEvent(emailSend.id, data, 'complained');



        console.log(`Recorded complaint event for email_send ${emailSend.id}`);
      }
    }

    // Add to bounced emails table with tenant-scoped complaint
    if (email) {
      // Check if already exists
      const existingBounce = await db.query.bouncedEmails.findFirst({
        where: sql`${bouncedEmails.email} = ${email}`,
      });

      if (!existingBounce) {
        await db.insert(bouncedEmails).values({
          email,
          bounceType: 'complaint',
          bounceReason: description,
          firstBouncedAt: new Date(),
          lastBouncedAt: new Date(),
          sourceTenantId: sourceTenantId,
          suppressionReason: reason,
        });
        console.log(`Added spam complaint: ${email} (sourceTenantId=${sourceTenantId || 'unknown'})`);
      }
    }
  } catch (error) {
    console.error('Error handling email complained event:', error);
  }
}

async function handleEmailSuppressed(data: any, tenantId?: string) {
  try {
    const nlTags = extractNewsletterTags(data);
    console.log('Email suppressed event:', { providerMessageId: data.email_id || data.id, ...(nlTags && { newsletterTags: nlTags }) });

    const providerMessageId = extractProviderMessageId(data);
    // Use extractRecipientEmail to handle Resend's data.to array format (same as all other handlers)
    const email = extractRecipientEmail(data) || data.email || data.Email;
    const reason = data.reason || data.type || 'suppressed';
    const description = data.description || data.message || 'Email suppressed by provider';

    if (!email) {
      console.error('Could not extract email from suppression webhook data:', JSON.stringify(data, null, 2));
      return;
    }

    console.log(`Processing suppression event for: ${email}`);

    let sourceTenantId: string | null = tenantId ?? null;

    // Update email_sends if we have provider_message_id
    if (providerMessageId) {
      const emailSend = await findEmailSendByProviderId(providerMessageId, tenantId);
      if (emailSend) {
        sourceTenantId = emailSend.tenantId || null;

        await db.update(emailSends)
          .set({
            status: 'suppressed',
            errorMessage: description,
            updatedAt: new Date(),
          })
          .where(sql`${emailSends.id} = ${emailSend.id} AND ${emailSends.tenantId} = ${emailSend.tenantId}`);

        // Create email_events record
        await createEmailEvent(emailSend.id, data, 'suppressed');



        console.log(`Updated email_send ${emailSend.id} as suppressed`);
      }
    }

    // Add to global suppression list (bouncedEmails table)
    if (email) {
      const emailLower = email.toLowerCase().trim();

      const existingSuppression = await db.query.bouncedEmails.findFirst({
        where: sql`${bouncedEmails.email} = ${emailLower}`,
      });

      if (!existingSuppression) {
        await db.insert(bouncedEmails).values({
          email: emailLower,
          bounceType: 'suppressed',
          bounceReason: description,
          firstBouncedAt: new Date(),
          lastBouncedAt: new Date(),
          sourceTenantId,
          suppressionReason: reason,
        });
        console.log(`Added suppressed email to global list: ${emailLower}`);
      } else {
        // Update existing record with latest suppression info
        await db.update(bouncedEmails)
          .set({
            lastBouncedAt: new Date(),
            bounceCount: sql`COALESCE(${bouncedEmails.bounceCount}, 1) + 1`,
            isActive: true,
            updatedAt: new Date(),
          })
          .where(sql`${bouncedEmails.id} = ${existingSuppression.id}`);
      }

      // Update contact status to 'suppressed' for all tenants that have this contact
      try {
        if (sourceTenantId) {
          await db.update(emailContacts)
            .set({
              status: 'suppressed',
              lastActivity: new Date(),
              updatedAt: new Date(),
            })
            .where(sql`LOWER(${emailContacts.email}) = ${emailLower} AND ${emailContacts.tenantId} = ${sourceTenantId} AND ${emailContacts.status} != 'suppressed'`);
          console.log(`Updated contact status to suppressed for: ${emailLower}`);
        } else {
          console.log(`Skipped contact status update for suppressed email without source tenant: ${emailLower}`);
        }
      } catch (contactErr) {
        console.error('Error updating contact status for suppressed email:', contactErr);
      }
    }
  } catch (error) {
    console.error('Error handling email suppressed event:', error);
  }
}

async function handleEmailOpened(data: any, tenantId?: string) {
  try {
    const nlTags = extractNewsletterTags(data);
    console.log('Email opened event:', { providerMessageId: data.email_id || data.id, ...(nlTags && { newsletterTags: nlTags }) });

    // Extract provider_message_id from webhook data
    const providerMessageId = extractProviderMessageId(data);
    if (!providerMessageId) {
      console.error('Could not extract provider_message_id from webhook data');
      return;
    }

    console.log(`Processing opened event for provider_message_id: ${providerMessageId}`, nlTags ? `[trackingId=${nlTags.trackingId}]` : '');

    // Find the email_sends record
    const emailSend = await findEmailSendByProviderId(providerMessageId, tenantId);
    if (!emailSend) {
      console.log(`Email send record not found for provider_message_id: ${providerMessageId}`);
      return;
    }

    // Check if this email was already opened/clicked before (to avoid counting subsequent opens)
    // Use emailActivity table (where open tracking data lives) with the provider email_id
    const providerEmailId = data.email_id || data.id || data.MessageID;
    let isFirstOpen = false;
    if (emailSend.contactId && providerEmailId) {
      const existingOpens = await db.select({ count: sql<number>`cast(count(*) as int)` })
        .from(emailActivity)
        .where(sql`${emailActivity.contactId} = ${emailSend.contactId} AND ${emailActivity.tenantId} = ${emailSend.tenantId} AND ${emailActivity.activityType} IN ('opened', 'clicked') AND ${emailActivity.activityData}::text LIKE ${'%' + providerEmailId + '%'}`);
      isFirstOpen = (existingOpens[0]?.count ?? 0) === 0;
    } else if (emailSend.contactId) {
      // Fallback: check emailEvents if no provider email ID available
      const existingOpens = await db.select({ count: sql<number>`cast(count(*) as int)` })
        .from(emailEvents)
        .where(sql`${emailEvents.emailSendId} = ${emailSend.id} AND ${emailEvents.eventType} IN ('opened', 'clicked')`);
      isFirstOpen = (existingOpens[0]?.count ?? 0) === 0;
    }

    // Create email_events record (always record the event for audit trail)
    await createEmailEvent(emailSend.id, data, 'opened');

    // Update contact metrics if contact is linked - only increment open count on first open
    if (emailSend.contactId) {
      if (isFirstOpen) {
        await updateContactMetrics(emailSend.contactId, 'opened', emailSend.tenantId);
      } else {
        // Still update lastActivity for subsequent opens, but don't increment counter
        await db.update(emailContacts)
          .set({ lastActivity: new Date(), updatedAt: new Date() })
          .where(sql`${emailContacts.id} = ${emailSend.contactId} AND ${emailContacts.tenantId} = ${emailSend.tenantId}`);
      }
    }

    console.log(`Successfully processed opened event for email_send: ${emailSend.id}`);
  } catch (error) {
    console.error('Error handling email opened event:', error);
  }
}

async function handleEmailClicked(data: any, tenantId?: string) {
  try {
    const nlTags = extractNewsletterTags(data);
    console.log('Email clicked event:', { providerMessageId: data.email_id || data.id, ...(nlTags && { newsletterTags: nlTags }) });

    // Extract provider_message_id from webhook data
    const providerMessageId = extractProviderMessageId(data);
    if (!providerMessageId) {
      console.error('Could not extract provider_message_id from webhook data');
      return;
    }

    console.log(`Processing clicked event for provider_message_id: ${providerMessageId}`, nlTags ? `[trackingId=${nlTags.trackingId}]` : '');

    // Find the email_sends record
    const emailSend = await findEmailSendByProviderId(providerMessageId, tenantId);
    if (!emailSend) {
      console.log(`Email send record not found for provider_message_id: ${providerMessageId}`);
      return;
    }

    // Check if this email was already opened/clicked before (clicks count as opens)
    // Use emailActivity table (where open tracking data lives) with the provider email_id
    const providerEmailId = data.email_id || data.id || data.MessageID;
    let isFirstOpen = false;
    if (emailSend.contactId && providerEmailId) {
      const existingOpens = await db.select({ count: sql<number>`cast(count(*) as int)` })
        .from(emailActivity)
        .where(sql`${emailActivity.contactId} = ${emailSend.contactId} AND ${emailActivity.tenantId} = ${emailSend.tenantId} AND ${emailActivity.activityType} IN ('opened', 'clicked') AND ${emailActivity.activityData}::text LIKE ${'%' + providerEmailId + '%'}`);
      isFirstOpen = (existingOpens[0]?.count ?? 0) === 0;
    } else if (emailSend.contactId) {
      // Fallback: check emailEvents if no provider email ID available
      const existingOpens = await db.select({ count: sql<number>`cast(count(*) as int)` })
        .from(emailEvents)
        .where(sql`${emailEvents.emailSendId} = ${emailSend.id} AND ${emailEvents.eventType} IN ('opened', 'clicked')`);
      isFirstOpen = (existingOpens[0]?.count ?? 0) === 0;
    }

    // Create email_events record (always record the event for audit trail)
    await createEmailEvent(emailSend.id, data, 'clicked');

    // Update contact metrics if contact is linked - only increment open count on first interaction
    if (emailSend.contactId) {
      if (isFirstOpen) {
        await updateContactMetrics(emailSend.contactId, 'clicked', emailSend.tenantId);
      } else {
        // Still update lastActivity for subsequent clicks, but don't increment open counter
        await db.update(emailContacts)
          .set({ lastActivity: new Date(), updatedAt: new Date() })
          .where(sql`${emailContacts.id} = ${emailSend.contactId} AND ${emailContacts.tenantId} = ${emailSend.tenantId}`);
      }
    }

    console.log(`Successfully processed clicked event for email_send: ${emailSend.id}`);
  } catch (error) {
    console.error('Error handling email clicked event:', error);
  }
}

// Helper function to extract provider_message_id from webhook data
function extractProviderMessageId(data: any): string | null {
  // Resend format - uses email_id
  if (data.email_id) {
    return data.email_id;
  }

  // Postmark format - uses MessageID
  if (data.MessageID) {
    return data.MessageID;
  }

  // Fallback for generic id field
  if (data.id) {
    return data.id;
  }

  console.error('Could not find provider_message_id in webhook data:', JSON.stringify(data, null, 2));
  return null;
}

// Helper function to extract newsletter tracking tags from Resend webhook data
// Resend sends tags as an object: { tagName: tagValue } in the webhook payload
function extractNewsletterTags(data: any): { type?: string; newsletterId?: string; groupUUID?: string; tenantId?: string; recipientId?: string; trackingId?: string } | null {
  const tags = data.tags;
  if (!tags || typeof tags !== 'object') return null;

  const result: any = {};
  if (tags.type) result.type = tags.type;
  if (tags.newsletterId) result.newsletterId = tags.newsletterId;
  if (tags.groupUUID) result.groupUUID = tags.groupUUID;
  if (tags.tenantId) result.tenantId = tags.tenantId;
  if (tags.recipientId) result.recipientId = tags.recipientId;
  if (tags.trackingId) result.trackingId = tags.trackingId;

  return Object.keys(result).length > 0 ? result : null;
}

// Helper function to extract recipient email from webhook data
function extractRecipientEmail(data: any): string | null {
  // Resend format - uses 'to' as array of recipients
  if (data.to && Array.isArray(data.to)) {
    const recipient = data.to[0];
    if (typeof recipient === 'string') return recipient;
    if (recipient && recipient.email) return recipient.email;
  } else if (data.to && typeof data.to === 'string') {
    return data.to;
  }

  // Direct email field fallback
  if (data.email) return data.email;

  // Postmark format
  if (data.Email) return data.Email;

  return null;
}

// Helper function to find email_sends by provider_message_id
async function findEmailSendByProviderId(providerMessageId: string, tenantId?: string) {
  try {
    const emailSend = await db.query.emailSends.findFirst({
      where: tenantId
        ? sql`${emailSends.providerMessageId} = ${providerMessageId} AND ${emailSends.tenantId} = ${tenantId}`
        : sql`${emailSends.providerMessageId} = ${providerMessageId}`,
    });

    return emailSend;
  } catch (error) {
    console.error('Error finding email_send by provider_message_id:', error);
    return null;
  }
}

// Helper function to update contact metrics
async function updateContactMetrics(contactId: string, activityType: string, tenantId: string) {
  try {
    const now = new Date();

    // Build the update object based on activity type
    const updateData: any = {
      lastActivity: now,
      updatedAt: now,
    };

    // Update specific metrics based on activity type
    switch (activityType) {
      case 'sent':
        updateData.emailsSent = sql`${emailContacts.emailsSent} + 1`;
        break;
      case 'opened':
        updateData.emailsOpened = sql`${emailContacts.emailsOpened} + 1`;
        break;
      case 'clicked':
        // Clicks also count as opens
        updateData.emailsOpened = sql`${emailContacts.emailsOpened} + 1`;
        break;
    }

    await db.update(emailContacts)
      .set(updateData)
      .where(sql`${emailContacts.id} = ${contactId} AND ${emailContacts.tenantId} = ${tenantId}`);

    console.log(`Updated contact ${contactId} metrics for ${activityType}`);
  } catch (error) {
    console.error('Error updating contact metrics:', error);
  }
}

// Helper function to create email_events record
async function createEmailEvent(emailSendId: string, webhookData: any, eventType: string) {
  try {
    // Extract additional data from webhook
    const userAgent = webhookData.user_agent || webhookData.UserAgent;
    const ipAddress = webhookData.ip_address || webhookData.IPAddress;
    const webhookId = webhookData.id || webhookData.MessageID || webhookData.email_id;

    await db.insert(emailEvents).values({
      emailSendId,
      eventType,
      eventData: JSON.stringify(webhookData),
      userAgent,
      ipAddress,
      webhookId,
      occurredAt: new Date(),
    });

    console.log(`Created ${eventType} event record for email_send ${emailSendId}`);
  } catch (error) {
    console.error('Error creating email event record:', error);
  }
}
