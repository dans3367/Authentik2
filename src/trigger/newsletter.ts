import { workerSender } from "../../shared/mail/workerSender";
import { customerBackend } from "../../shared/mail/backend";
import { task, wait, logger, metadata, retry } from "@trigger.dev/sdk/v3";
import { sendVerifiedBatch, sendVerifiedEmail } from "../../shared/resendDelivery";
import { createHmac } from "crypto";
import { z } from "zod";
import { trackEmailBatch, type TrackedRecipient, completeEmailCampaign } from "../../server/utils/convexEmailTracker";
import { DB_RETRY_CONFIG, dbConnectionCatchError } from "./retryStrategy";
import { buildReactionButtonsHtml } from "./newsletterReactionHtml";

// Threshold: 5+ emails in a batch triggers bulk send via batch API
const BULK_THRESHOLD = 5;

interface BulkSendResult {
  recipientEmail: string;
  recipientId: string;
  success: boolean;
  providerMessageId?: string;
  error?: string;
  provider: import('../../shared/mail/types').Provider;
}

/**
 * Helper to inject content before the footer marker (inside the document body)
 */
function injectBeforeFooter(htmlContent: string, injection: string): string {
  const footerMarker = '<!-- Footer -->';
  if (htmlContent.includes(footerMarker)) {
    return htmlContent.replace(footerMarker, `${injection}\n\n      ${footerMarker}`);
  }
  // Fallback: insert before closing </div></body>
  const closingMatch = htmlContent.lastIndexOf('</div>\n  </body>');
  if (closingMatch !== -1) {
    return htmlContent.slice(0, closingMatch) + injection + '\n' + htmlContent.slice(closingMatch);
  }
  // Last resort: insert before </body>
  return htmlContent.includes('</body>') ? htmlContent.replace('</body>', `${injection}\n</body>`) : htmlContent + injection;
}

/**
 * Inject per-recipient reaction bar into the email HTML content.
 * Inserts the reaction bar just before the footer section.
 */
function injectReactionBar(content: string, baseUrl: string, newsletterId: string, recipientId: string): string {
  const reactionHtml = buildReactionButtonsHtml(baseUrl, newsletterId, recipientId);
  return injectBeforeFooter(content, reactionHtml);
}

async function eligibleRecipients(tenantId: string, newsletterId: string, recipients: NewsletterRecipient[]) {
  const secret = process.env.INTERNAL_SERVICE_SECRET;
  if (!secret) throw new Error("Missing campaign verification configuration");
  const body = JSON.stringify({
    action: "campaign-recipients", tenantId, newsletterId,
    recipients: recipients.map(({ id, email }) => ({ id, email })),
  });
  const timestamp = String(Date.now());
  const url = new URL(`/api/newsletters/internal/${encodeURIComponent(newsletterId)}/recipients`, process.env.API_URL || "http://localhost:5002");
  const response = await fetch(url, {
    method: "POST", redirect: "error", body, signal: AbortSignal.timeout(30000),
    headers: {
      "content-type": "application/json", "x-internal-service": "trigger.dev",
      "x-internal-timestamp": timestamp,
      "x-internal-signature": createHmac("sha256", secret).update(timestamp + "." + body).digest("hex"),
    },
  });
  if (!response.ok) throw new Error(`Campaign preference check failed (${response.status})`);
  const allowed = z.array(z.object({
    id: z.string(), email: z.string(), token: z.string().min(1), type: z.enum(["marketing", "newsletters"]),
  })).parse((await response.json()).recipients);
  return recipients.flatMap(r => {
    const match = allowed.find(c => c.id === r.id && c.email.trim().toLowerCase() === r.email.trim().toLowerCase());
    return match ? [{ ...r, unsubscribeToken: match.token, category: match.type }] : [];
  });
}

function campaignMessage(html: string, recipient: NewsletterRecipient, baseUrl?: string) {
  if (!recipient.unsubscribeToken || !recipient.category) throw new Error("Missing unsubscribe link");
  const url = new URL("/api/email/unsubscribe", baseUrl || process.env.APP_URL || process.env.API_URL);
  url.searchParams.set("token", recipient.unsubscribeToken);
  url.searchParams.set("type", recipient.category);
  const footer = `<p style="padding:20px;text-align:center;font:13px/1.5 system-ui,sans-serif">
    <a href="${url.href}" style="color:#475569">Manage email preferences or unsubscribe</a></p>`;
  return {
    html: injectBeforeFooter(html, footer),
    text: html.replace(/<[^>]*>/g, "") + "\n\nManage email preferences or unsubscribe: " + url.href,
    headers: { "List-Unsubscribe": `<${url.href}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

/**
 * Send a batch of emails using Resend batch API (up to 100 per call).
 * Returns per-recipient results with provider message IDs for tracking.
 */
async function sendBulkEmails(opts: {
  batchId: string;
  recipients: NewsletterRecipient[];
  subject: string;
  content: string;
  newsletterId: string;
  groupUUID: string;
  tenantId: string;
  reactionsEnabled?: boolean;
  baseUrl?: string;
}): Promise<BulkSendResult[]> {
  const { recipients, subject, content, newsletterId, groupUUID, tenantId, reactionsEnabled, baseUrl } = opts;

  // Build Resend batch payload (max 100 per call)
  const buildMessage = (r: NewsletterRecipient, index: number, from: string) => {
    const emailTrackingId = `${opts.batchId}-${index}`;
    // Substitute per-recipient template variables
    let recipientHtml = substituteVariables(content, r);
    // Inject per-recipient reaction bar if enabled
    if (reactionsEnabled && baseUrl) {
      recipientHtml = injectReactionBar(recipientHtml, baseUrl, newsletterId, r.id);
    }
    return {
      from,
      to: r.email,
      subject,
      ...campaignMessage(recipientHtml, r, baseUrl),
      tags: [
        { name: "type", value: "newsletter" },
        { name: "newsletterId", value: newsletterId },
        { name: "groupUUID", value: groupUUID },
        { name: "tenantId", value: tenantId },
        { name: "recipientId", value: r.id },
        { name: "trackingId", value: emailTrackingId },
      ],
    };
  };

  try {
    const sender = await workerSender(tenantId);
    const batchPayload = recipients.map((recipient, index) => buildMessage(recipient, index, sender.address));
    const ids = await sendVerifiedBatch(batchPayload, opts.batchId, sender);
    return recipients.map((recipient, index) => ({
      recipientEmail: recipient.email,
      recipientId: recipient.id,
      success: !!ids[index].id,
      error: ids[index].error,
      providerMessageId: ids[index].id || undefined,
      provider: customerBackend().name,
    }));
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    logger.error("Newsletter batch failed", { newsletterId, error });
    return recipients.map(recipient => ({
      recipientEmail: recipient.email,
      recipientId: recipient.id,
      success: false,
      error,
      provider: customerBackend().name,
    }));
  }
}

// Schema for newsletter recipient
const recipientSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  phoneNumber: z.string().optional(),
  address: z.string().optional(),
  unsubscribeToken: z.string().optional(),
  category: z.enum(["marketing", "newsletters"]).optional(),
  preferredLanguage: z.string().optional(),
});

/**
 * Resolve the correct subject and content for a recipient based on their preferredLanguage.
 * Falls back to the source content if no translation is available.
 */
function resolveRecipientContent(
  recipient: NewsletterRecipient,
  defaultSubject: string,
  defaultContent: string,
  translatedContents?: Record<string, { subject: string; content: string }>,
  sourceLanguage?: string
): { subject: string; content: string } {
  const lang = recipient.preferredLanguage || sourceLanguage || 'en';
  const src = sourceLanguage || 'en';

  // If recipient speaks the source language or no translations provided, use defaults
  if (lang === src || !translatedContents) {
    return { subject: defaultSubject, content: defaultContent };
  }

  // Look up translation for the recipient's language
  const translation = translatedContents[lang];
  if (translation) {
    return { subject: translation.subject, content: translation.content };
  }

  // Fallback to source content
  return { subject: defaultSubject, content: defaultContent };
}

/**
 * Replace {{variable}} placeholders in newsletter HTML with per-recipient values.
 */
function substituteVariables(html: string, recipient: NewsletterRecipient): string {
  return html
    .replace(/\{\{first_name\}\}/g, recipient.firstName || '')
    .replace(/\{\{last_name\}\}/g, recipient.lastName || '')
    .replace(/\{\{email\}\}/g, recipient.email || '')
    .replace(/\{\{phone\}\}/g, recipient.phoneNumber || '')
    .replace(/\{\{address\}\}/g, recipient.address || '')
    .replace(/\{\{office_hours\}\}/g, '');
}

// Schema for newsletter job payload
// Schema for translated content per language
const translatedContentSchema = z.object({
  subject: z.string(),
  content: z.string(),
});

const newsletterJobSchema = z.object({
  jobId: z.string(),
  newsletterId: z.string(),
  tenantId: z.string(),
  userId: z.string(),
  groupUUID: z.string(),
  subject: z.string(),
  content: z.string(),
  recipients: z.array(recipientSchema),
  batchSize: z.number().int().positive().default(25),
  totalForTracking: z.number().int().nonnegative().optional(),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
  scheduledFor: z.string().optional(),
  reactionsEnabled: z.boolean().default(true),
  baseUrl: z.string().optional(),
  // Translation support: map of language code → { subject, content }
  // If provided, recipients with a preferredLanguage get translated content
  translatedContents: z.record(z.string(), translatedContentSchema).optional(),
  sourceLanguage: z.string().optional(),
});

export type NewsletterJobPayload = z.infer<typeof newsletterJobSchema>;
export type NewsletterRecipient = z.infer<typeof recipientSchema>;

/**
 * Update newsletter status via authenticated internal endpoint.
 */
async function updateNewsletterStatusInternal(
  newsletterId: string,
  tenantId: string,
  status: string,
  stats: { sentCount: number; failedCount: number; totalCount: number }
): Promise<void> {
  const apiUrl = process.env.API_URL;
  const secret = process.env.INTERNAL_SERVICE_SECRET;

  if (!secret) {
    logger.warn("INTERNAL_SERVICE_SECRET not configured, skipping status update");
    return;
  }

  // Build ordered list of base URLs to try.
  // Primary: remote (web.zendwise.work) for production reliability.
  // Fallback: localhost for dev or when Cloudflare tunnel is down.
  const urls: string[] = [];
  const remoteUrl = "https://web.zendwise.work";
  const localUrl = apiUrl && (apiUrl.includes("localhost") || apiUrl.includes("127.0.0.1"))
    ? apiUrl
    : `http://localhost:${process.env.PORT || "5002"}`;

  if (apiUrl && !apiUrl.includes("localhost") && !apiUrl.includes("127.0.0.1")) {
    // API_URL is a real remote URL — use it as primary
    urls.push(apiUrl);
  } else {
    // API_URL is localhost or unset — try remote first, then local fallback
    urls.push(remoteUrl, localUrl);
  }

  const body = { tenantId, status, ...stats };

  for (const baseUrl of urls) {
    try {
      await retry.onThrow(
        async () => {
          // Generate fresh timestamp + signature on each attempt (prevents replay rejection)
          const timestamp = Date.now();
          const signaturePayload = `${timestamp}.${JSON.stringify(body)}`;
          const signature = createHmac("sha256", secret).update(signaturePayload).digest("hex");

          const url = `${baseUrl}/api/newsletters/internal/${newsletterId}/status`;
          logger.info(`Calling status update: ${url}`, { status, stats });

          const response = await fetch(url, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              "x-internal-service": "trigger.dev",
              "x-internal-timestamp": timestamp.toString(),
              "x-internal-signature": signature,
            },
            body: JSON.stringify(body),
          });

          if (!response.ok) {
            const responseText = await response.text().catch(() => "");
            const msg = `Failed to update newsletter ${newsletterId} status via ${baseUrl}: HTTP ${response.status} - ${responseText.slice(0, 200)}`;
            logger.error(msg);
            throw new Error(msg);
          }

          logger.info(`Newsletter ${newsletterId} status updated to: ${status} via ${baseUrl}`);
        },
        { maxAttempts: 3, randomize: true, minTimeoutInMs: 2000, maxTimeoutInMs: 10000, factor: 2 }
      );
      // Success — stop trying other URLs
      return;
    } catch (err) {
      logger.warn(`Status update via ${baseUrl} failed, trying next URL if available`, {
        error: err instanceof Error ? err.message : String(err),
        newsletterId,
      });
    }
  }

  // All URLs exhausted — throw so the caller's try/catch can log it
  throw new Error(`All status update endpoints failed for newsletter ${newsletterId}`);
}

/**
 * Send a single newsletter email
 */
export const sendNewsletterEmailTask = task({
  id: "send-newsletter-email",
  maxDuration: 60,
  retry: DB_RETRY_CONFIG,
  catchError: dbConnectionCatchError,
  run: async (payload: {
    newsletterId: string;
    groupUUID: string;
    tenantId: string;
    userId: string;
    recipient: NewsletterRecipient;
    baseUrl?: string;
    subject: string;
    content: string;
  }, { ctx }) => {
    const { subject, content, newsletterId, groupUUID, tenantId } = payload;
    const [recipient] = await eligibleRecipients(tenantId, newsletterId, [payload.recipient]);
    if (!recipient) return { success: false, recipientId: payload.recipient.id, email: payload.recipient.email, error: 'Recipient opted out' };

    logger.info("Sending newsletter email", {
      newsletterId,
      recipientEmail: recipient.email,
    });

    try {
      const emailTrackingId = ctx.run.id;

      const sender = await workerSender(tenantId);
      const { data: emailData, error: sendError } = await sendVerifiedEmail({
        from: sender.address,
        to: recipient.email,
        subject,
        ...campaignMessage(content, recipient, payload.baseUrl),
        tags: [
          { name: "type", value: "newsletter" },
          { name: "newsletterId", value: newsletterId },
          { name: "groupUUID", value: groupUUID },
          { name: "tenantId", value: tenantId },
          { name: "recipientId", value: recipient.id },
          { name: "trackingId", value: emailTrackingId },
        ],
      }, emailTrackingId, sender);

      if (sendError) {
        logger.error("Failed to send newsletter email", { error: sendError });
        return {
          success: false,
          recipientId: recipient.id,
          email: recipient.email,
          error: sendError.message || String(sendError),
        };
      }

      logger.info("Newsletter email sent successfully", {
        emailId: emailData?.id,
        recipientEmail: recipient.email,
      });

      return {
        success: true,
        recipientId: recipient.id,
        email: recipient.email,
        emailId: emailData?.id,
        sentAt: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      logger.error("Exception sending newsletter email", { error: errorMessage });
      return {
        success: false,
        recipientId: recipient.id,
        email: recipient.email,
        error: errorMessage,
      };
    }
  },
});

/**
 * Process a batch of newsletter recipients
 */
export const processNewsletterBatchTask = task({
  id: "process-newsletter-batch",
  maxDuration: 300, // 5 minutes per batch
  retry: DB_RETRY_CONFIG,
  catchError: dbConnectionCatchError,
  run: async (payload: {
    newsletterId: string;
    groupUUID: string;
    tenantId: string;
    userId: string;
    recipients: NewsletterRecipient[];
    subject: string;
    content: string;
    batchNumber: number;
    totalBatches: number;
    reactionsEnabled?: boolean;
    baseUrl?: string;
  }, { ctx }) => {
    const { batchNumber, totalBatches, newsletterId } = payload;
    const recipients = await eligibleRecipients(payload.tenantId, newsletterId, payload.recipients);

    logger.info(`Processing newsletter batch ${batchNumber}/${totalBatches}`, {
      newsletterId,
      recipientCount: recipients.length,
    });

    metadata.set("batchNumber", batchNumber);
    metadata.set("totalBatches", totalBatches);
    metadata.set("recipientCount", recipients.length);

    const results: { success: boolean; email: string; error?: string; providerMessageId?: string }[] = [];

    if (recipients.length >= BULK_THRESHOLD) {
      // ── BULK SEND: use the configured provider ──
      const bulkChunks: NewsletterRecipient[][] = [];
      for (let c = 0; c < recipients.length; c += 100) {
        bulkChunks.push(recipients.slice(c, c + 100));
      }

      for (const [chunkIndex, chunk] of bulkChunks.entries()) {
        const bulkResults = await sendBulkEmails({
          batchId: `${ctx.run.id}-${chunkIndex}`,
          recipients: chunk,
          subject: payload.subject,
          content: payload.content,
          newsletterId: payload.newsletterId,
          groupUUID: payload.groupUUID,
          tenantId: payload.tenantId,
          reactionsEnabled: payload.reactionsEnabled,
          baseUrl: payload.baseUrl,
        });

        for (const result of bulkResults) {
          results.push({
            success: result.success,
            email: result.recipientEmail,
            error: result.error,
            providerMessageId: result.providerMessageId,
          });
        }
      }
    } else {
      // ── INDIVIDUAL SEND: fewer than BULK_THRESHOLD recipients ──
      for (let i = 0; i < recipients.length; i++) {
        const recipient = recipients[i];

        try {
          const emailTrackingId = `${ctx.run.id}-${i}`;
          // Substitute variables and inject per-recipient reaction bar if enabled
          let recipientHtml = substituteVariables(payload.content, recipient);
          if (payload.reactionsEnabled && payload.baseUrl) {
            recipientHtml = injectReactionBar(recipientHtml, payload.baseUrl, payload.newsletterId, recipient.id);
          }

          const sender = await workerSender(payload.tenantId);
          const { data: emailData, error: sendError } = await sendVerifiedEmail({
            from: sender.address,
            to: recipient.email,
            subject: payload.subject,
            ...campaignMessage(recipientHtml, recipient, payload.baseUrl),
            tags: [
              { name: "type", value: "newsletter" },
              { name: "newsletterId", value: payload.newsletterId },
              { name: "groupUUID", value: payload.groupUUID },
              { name: "tenantId", value: payload.tenantId },
              { name: "recipientId", value: recipient.id },
              { name: "trackingId", value: emailTrackingId },
            ],
          }, emailTrackingId, sender);

          if (sendError) {
            results.push({ success: false, email: recipient.email, error: sendError.message || String(sendError) });
          } else {
            results.push({ success: true, email: recipient.email, providerMessageId: emailData?.id });
          }
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : "Unknown error";
          results.push({ success: false, email: recipient.email, error: errorMessage });
        }

        // Small delay between individual emails to avoid rate limiting
        if (i < recipients.length - 1) {
          await wait.for({ seconds: 0.5 });
        }
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failedCount = results.filter((r) => !r.success).length;

    logger.info(`Batch ${batchNumber} completed`, {
      newsletterId,
      success: successCount,
      failed: failedCount,
      mode: recipients.length >= BULK_THRESHOLD ? "bulk" : "individual",
    });

    return {
      batchNumber,
      totalBatches,
      success: successCount,
      failed: failedCount,
      results,
    };
  },
});

/**
 * Main newsletter sending task - orchestrates the entire newsletter send
 */
export const sendNewsletterTask = task({
  id: "send-newsletter",
  maxDuration: 3600, // 1 hour max for large newsletters
  retry: DB_RETRY_CONFIG,
  catchError: dbConnectionCatchError,
  run: async (payload: NewsletterJobPayload, { ctx }) => {
    const data = newsletterJobSchema.parse(payload);

    logger.info("Starting newsletter send", {
      jobId: data.jobId,
      newsletterId: data.newsletterId,
      totalRecipients: data.recipients.length,
    });

    // Initialize progress metadata
    metadata.set("status", "starting");
    metadata.set("totalRecipients", data.recipients.length);
    metadata.set("sentCount", 0);
    metadata.set("failedCount", 0);
    metadata.set("progress", 0);

    // Check if scheduled for later
    if (data.scheduledFor) {
      const scheduledDate = new Date(data.scheduledFor);
      if (scheduledDate > new Date()) {
        logger.info("Newsletter scheduled for later", { scheduledFor: data.scheduledFor });
        metadata.set("status", "waiting");
        await wait.until({ date: scheduledDate });
      }
    }

    // NOTE: Suppression filtering is done by the server (newsletterRoutes.ts) BEFORE
    // triggering this task. Recipients passed here are already filtered.
    // Convex tracking for suppressed contacts is also handled server-side.

    const validRecipients = data.recipients;

    logger.info("Processing recipients", {
      count: validRecipients.length,
    });

    metadata.set("validRecipients", validRecipients.length);

    if (validRecipients.length === 0) {
      logger.warn("No valid recipients after filtering");

      await completeEmailCampaign({ campaignId: data.newsletterId, sentCount: 0, failedCount: 0 });

      try {
        await updateNewsletterStatusInternal(data.newsletterId, data.tenantId, "sent", {
          sentCount: 0,
          failedCount: 0,
          totalCount: 0,
        });
      } catch (statusErr) {
        logger.error("Failed to update newsletter status to 'sent' (non-fatal, emails were not sent)", {
          error: statusErr instanceof Error ? statusErr.message : String(statusErr),
          newsletterId: data.newsletterId,
        });
      }
      return {
        success: true,
        jobId: data.jobId,
        newsletterId: data.newsletterId,
        sentCount: 0,
        failedCount: 0,
        totalCount: 0,
      };
    }

    metadata.set("status", "processing");

    // Create batches
    const batchSize = Math.min(data.batchSize, 100);
    const batches: NewsletterRecipient[][] = [];
    for (let i = 0; i < validRecipients.length; i += batchSize) {
      batches.push(validRecipients.slice(i, i + batchSize));
    }

    metadata.set("totalBatches", batches.length);

    let totalSent = 0;
    let totalFailed = 0;
    const errors: { email: string; error: string }[] = [];

    let bulkIndex = 0;
    // Process batches sequentially
    for (let i = 0; i < batches.length; i++) {
      const batch = await eligibleRecipients(data.tenantId, data.newsletterId, batches[i]);
      const tracked: TrackedRecipient[] = batches[i].filter(r => !batch.some(c => c.id === r.id)).map(r => ({
        recipientEmail: r.email, recipientId: r.id, status: "suppressed", error: "Recipient no longer eligible",
      }));
      const batchNumber = i + 1;

      logger.info(`Processing batch ${batchNumber}/${batches.length}`, {
        recipientCount: batch.length,
        mode: batch.length >= BULK_THRESHOLD ? "bulk" : "individual",
      });

      metadata.set("currentBatch", batchNumber);

      if (batch.length >= BULK_THRESHOLD) {
        // ── BULK SEND: use the configured provider ──
        // Group recipients by language so each group gets the correct translated content
        const langGroups = new Map<string, NewsletterRecipient[]>();
        for (const r of batch) {
          const lang = r.preferredLanguage || data.sourceLanguage || 'en';
          const group = langGroups.get(lang) || [];
          group.push(r);
          langGroups.set(lang, group);
        }

        for (const [lang, langRecipients] of Array.from(langGroups.entries())) {
          // Resolve content for this language group
          const resolved = resolveRecipientContent(
            { preferredLanguage: lang } as NewsletterRecipient,
            data.subject,
            data.content,
            data.translatedContents,
            data.sourceLanguage,
          );

          // Resend batch API supports up to 100 per call; split if needed
          const bulkChunks: NewsletterRecipient[][] = [];
          for (let c = 0; c < langRecipients.length; c += 100) {
            bulkChunks.push(langRecipients.slice(c, c + 100));
          }

          for (const [chunkIndex, chunk] of bulkChunks.entries()) {
            const bulkResults = await sendBulkEmails({
              batchId: `${ctx.run.id}-bulk-${bulkIndex++}`,
              recipients: chunk,
              subject: resolved.subject,
              content: resolved.content,
              newsletterId: data.newsletterId,
              groupUUID: data.groupUUID,
              tenantId: data.tenantId,
              reactionsEnabled: data.reactionsEnabled,
              baseUrl: data.baseUrl,
            });

            for (const result of bulkResults) {
              if (result.success) totalSent++;
              else {
                totalFailed++;
                errors.push({ email: result.recipientEmail, error: result.error || "Unknown error" });
              }
              tracked.push({
                recipientEmail: result.recipientEmail, recipientId: result.recipientId,
                providerMessageId: result.providerMessageId, status: result.success ? "sent" : "failed",
                error: result.error,
              });
            }

            // Update progress after each bulk chunk
            const processed = totalSent + totalFailed;
            const progress = Math.round((processed / validRecipients.length) * 100);
            metadata.set("sentCount", totalSent);
            metadata.set("failedCount", totalFailed);
            metadata.set("progress", progress);
          }
        }
      } else {
        // ── INDIVIDUAL SEND: fewer than BULK_THRESHOLD recipients ──
        for (let j = 0; j < batch.length; j++) {
          const recipient = batch[j];

          try {
            const emailTrackingId = `${ctx.run.id}-${i}-${j}`;
            // Resolve translated content for this recipient's preferred language
            const resolved = resolveRecipientContent(
              recipient,
              data.subject,
              data.content,
              data.translatedContents,
              data.sourceLanguage,
            );

            // Substitute variables and inject per-recipient reaction bar if enabled
            let recipientHtml = substituteVariables(resolved.content, recipient);
            if (data.reactionsEnabled && data.baseUrl) {
              recipientHtml = injectReactionBar(recipientHtml, data.baseUrl, data.newsletterId, recipient.id);
            }
            const sender = await workerSender(data.tenantId);
            const { data: emailData, error: sendError } = await sendVerifiedEmail({
              from: sender.address,
              to: recipient.email,
              subject: resolved.subject,
              ...campaignMessage(recipientHtml, recipient, data.baseUrl),
              tags: [
                { name: "type", value: "newsletter" },
                { name: "newsletterId", value: data.newsletterId },
                { name: "groupUUID", value: data.groupUUID },
                { name: "tenantId", value: data.tenantId },
                { name: "recipientId", value: recipient.id },
                { name: "trackingId", value: emailTrackingId },
              ],
            }, emailTrackingId, sender);

            if (sendError) throw new Error(sendError.message || String(sendError));
            totalSent++;
            tracked.push({ recipientEmail: recipient.email, recipientId: recipient.id, providerMessageId: emailData?.id, status: "sent" });
          } catch (err) {
            totalFailed++;
            const error = err instanceof Error ? err.message : "Unknown error";
            errors.push({ email: recipient.email, error });
            tracked.push({ recipientEmail: recipient.email, recipientId: recipient.id, status: "failed", error });
          }

          // Update progress
          const processed = totalSent + totalFailed;
          const progress = Math.round((processed / validRecipients.length) * 100);
          metadata.set("sentCount", totalSent);
          metadata.set("failedCount", totalFailed);
          metadata.set("progress", progress);

          // Small delay between individual emails
          if (j < batch.length - 1) {
            await wait.for({ seconds: 0.5 });
          }
        }
      }

      await trackEmailBatch({
        tenantId: data.tenantId, campaignId: data.newsletterId, sendType: "newsletter",
        groupUUID: data.groupUUID, totalRecipients: data.totalForTracking ?? validRecipients.length, recipients: tracked,
      });

      // Delay between batches
      if (i < batches.length - 1) {
        await wait.for({ seconds: 2 });
      }
    }

    metadata.set("status", "completed");
    metadata.set("progress", 100);

    // Update newsletter status in database
    // CRITICAL: This must NOT throw — if it does, the entire task retries and
    // all emails are re-sent. The status update is best-effort; the emails
    // have already been delivered at this point.
    try {
      await updateNewsletterStatusInternal(data.newsletterId, data.tenantId, "sent", {
        sentCount: totalSent,
        failedCount: totalFailed,
        totalCount: validRecipients.length,
      });
    } catch (statusErr) {
      logger.error("Failed to update newsletter status to 'sent' (non-fatal, emails already sent)", {
        error: statusErr instanceof Error ? statusErr.message : String(statusErr),
        newsletterId: data.newsletterId,
        sentCount: totalSent,
        failedCount: totalFailed,
      });
    }

    await completeEmailCampaign({ campaignId: data.newsletterId, sentCount: totalSent, failedCount: totalFailed });

    logger.info("Newsletter send completed", {
      jobId: data.jobId,
      newsletterId: data.newsletterId,
      sent: totalSent,
      failed: totalFailed,
      total: validRecipients.length,
    });

    // Schedule analytics collection completion in 24 hours
    try {
      const analyticsHandle = await completeAnalyticsCollectionTask.trigger({
        newsletterId: data.newsletterId,
        tenantId: data.tenantId,
      });
      logger.info("Analytics completion task scheduled (24h delay)", {
        runId: analyticsHandle.id,
        newsletterId: data.newsletterId,
      });
    } catch (analyticsErr) {
      // Non-fatal: analytics task failure shouldn't affect send result
      logger.warn("Failed to schedule analytics completion task (non-fatal)", {
        error: analyticsErr instanceof Error ? analyticsErr.message : String(analyticsErr),
      });
    }

    return {
      success: true,
      jobId: data.jobId,
      newsletterId: data.newsletterId,
      sentCount: totalSent,
      failedCount: totalFailed,
      totalCount: validRecipients.length,
      errors: errors.length > 0 ? errors.slice(0, 50) : undefined, // Limit errors in response
    };
  },
});

/**
 * Schedule a newsletter for future sending
 */
export const scheduleNewsletterTask = task({
  id: "schedule-newsletter",
  maxDuration: 86400, // 24 hours max
  retry: DB_RETRY_CONFIG,
  catchError: dbConnectionCatchError,
  run: async (payload: NewsletterJobPayload & { scheduledFor: string }, { ctx }) => {
    const data = newsletterJobSchema.parse(payload);

    if (!data.scheduledFor) {
      throw new Error("scheduledFor is required for scheduled newsletters");
    }

    const scheduledDate = new Date(data.scheduledFor);

    logger.info("Scheduling newsletter", {
      jobId: data.jobId,
      newsletterId: data.newsletterId,
      scheduledFor: data.scheduledFor,
      recipientCount: data.recipients.length,
    });

    metadata.set("status", "scheduled");
    metadata.set("scheduledFor", data.scheduledFor);

    // Wait until scheduled time
    await wait.until({ date: scheduledDate });

    logger.info("Scheduled time reached, starting newsletter send", {
      jobId: data.jobId,
      newsletterId: data.newsletterId,
    });

    // Only the recorded run can reserve this scheduled send. The server
    // checks current permissions, tenant membership and review policy again.
    const secret = process.env.INTERNAL_SERVICE_SECRET;
    const apiUrl = process.env.API_URL || process.env.BASE_URL;
    if (!secret || !apiUrl) throw new Error("Scheduled sends require a server URL and INTERNAL_SERVICE_SECRET");
    const body = JSON.stringify({
      action: "claim-schedule", newsletterId: data.newsletterId, tenantId: data.tenantId,
      userId: data.userId, runId: ctx.run.id,
    });
    const timestamp = String(Date.now());
    const response = await fetch(new URL(`/api/newsletters/internal/${data.newsletterId}/claim-schedule`, apiUrl), {
      method: "POST", redirect: "error",
      headers: {
        "content-type": "application/json", "x-internal-service": "trigger.dev",
        "x-internal-timestamp": timestamp,
        "x-internal-signature": createHmac("sha256", secret).update(timestamp + "." + body).digest("hex"),
      },
      body,
    });
    if (!response.ok || (await response.json()).allowed !== true) {
      throw new Error(`Scheduled delivery not authorized (${response.status})`);
    }

    // Trigger the main send task
    const result = await sendNewsletterTask.triggerAndWait({
      ...data,
      scheduledFor: undefined, // Clear scheduledFor since we're sending now
    });

    if (result.ok) {
      return result.output;
    }

    throw new Error(`Newsletter send failed: ${result.error}`);
  },
});

/**
 * Complete analytics collection 24 hours after newsletter send.
 * This task waits 24 hours, then updates the newsletter_task_status row
 * for the 'analytics' task type to 'completed'.
 */
export const completeAnalyticsCollectionTask = task({
  id: "complete-analytics-collection",
  maxDuration: 90000, // 25 hours max (24h wait + buffer)
  retry: DB_RETRY_CONFIG,
  catchError: dbConnectionCatchError,
  run: async (payload: {
    newsletterId: string;
    tenantId: string;
  }) => {
    const { newsletterId, tenantId } = payload;

    logger.info("Analytics collection task started — waiting 24 hours", {
      newsletterId,
      tenantId,
    });

    metadata.set("status", "waiting");
    metadata.set("newsletterId", newsletterId);

    // Wait 24 hours for analytics data (opens, clicks, bounces) to accumulate
    await wait.for({ hours: 24 });

    logger.info("24-hour wait complete — marking analytics collection as completed", {
      newsletterId,
      tenantId,
    });

    metadata.set("status", "completing");

    // Update the newsletter_task_status via authenticated internal endpoint
    const apiUrl = process.env.API_URL;
    const secret = process.env.INTERNAL_SERVICE_SECRET;

    // Use web.zendwise.work when API_URL points to localhost
    const baseUrl = (!apiUrl || apiUrl.includes("localhost") || apiUrl.includes("127.0.0.1"))
      ? "https://web.zendwise.work"
      : apiUrl;

    if (!secret) {
      logger.warn("INTERNAL_SERVICE_SECRET not configured, skipping analytics status update");
      return { success: false, error: "INTERNAL_SERVICE_SECRET not configured" };
    }

    const timestamp = Date.now();
    const body = {
      newsletterId,
      tenantId,
      taskType: "analytics",
      status: "completed",
      progress: 100,
      completedAt: new Date().toISOString(),
    };
    const signaturePayload = `${timestamp}.${JSON.stringify(body)}`;
    const signature = createHmac("sha256", secret).update(signaturePayload).digest("hex");

    try {
      const response = await fetch(`${baseUrl}/api/newsletters/internal/${newsletterId}/complete-analytics`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-internal-service": "trigger.dev",
          "x-internal-timestamp": timestamp.toString(),
          "x-internal-signature": signature,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errText = await response.text();
        logger.warn(`Failed to update analytics status: ${response.status}`, { body: errText });
        return { success: false, error: `HTTP ${response.status}: ${errText}` };
      }

      logger.info("Analytics collection marked as completed", { newsletterId });
      metadata.set("status", "completed");
      return { success: true, newsletterId, completedAt: new Date().toISOString() };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      logger.error("Error updating analytics collection status", { error: errMsg });
      return { success: false, error: errMsg };
    }
  },
});
