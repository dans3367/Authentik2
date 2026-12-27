import { customerFromAddress, deliverySender } from "../../services/senderSettings";
import { customerBackend } from "@shared/mail/backend";
import { createHash, randomUUID } from "node:crypto";
import { Router } from "express";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { tasks } from "@trigger.dev/sdk/v3";
import { z } from "zod";
import {
  bouncedEmails,
  contactListMemberships,
  emailContacts,
  emailLists,
  emailSends,
  shops,
  templates,
  triggerTasks,
} from "@shared/schema";
import { attachmentBytes, audienceSchema, composeAddress, submissionSchema } from "@shared/emailCompose";
import type { composeEmailTask } from "../../../src/trigger/composeEmail";
import { db } from "../../db";
import { storage } from "../../storage";
import {
  authenticateToken,
  getEffectivePermissions,
  requestPermissions,
  requirePermission,
  requireTenant,
} from "../../middleware/auth-middleware";
import { requireTrustedOrigin } from "../../middleware/trusted-origin";
import { composeAudienceRateLimiter, composeSendRateLimiter } from "../../middleware/security";
import {
  emailAttachmentUpload,
  filesToBase64Attachments,
  handleEmailAttachmentError,
  validateAttachmentContent,
} from "../../middleware/emailAttachmentUpload";
import { asyncHandler } from "../../utils/asyncHandler";
import { getCustomerEmailBusiness } from "../../utils/emailBranding";
import { resolveShopId } from "../../utils/defaultShop";
import { composeSubject, renderComposeMessage, type ComposeEnvelope } from "../../utils/composeMessage";
import { sanitizeEmailHtml } from "./emailUtils";

export const composeRoutes = Router();
composeRoutes.use(authenticateToken, requireTenant, requirePermission("contacts.view"));

function senderAddress() {
  const from = process.env.EMAIL_FROM || "admin@zendwise.com";
  return composeAddress.parse(from.match(/<([^<>]+)>/)?.[1] || from);
}

composeRoutes.get(
  "/",
  asyncHandler(async (req, res) => {
    const { tenantId, email } = req.user;
    const permissions = await requestPermissions(req);
    const [business, lists, activeTemplates] = await Promise.all([
      getCustomerEmailBusiness(tenantId),
      permissions["segments.view"] ? db
        .select({ id: emailLists.id, name: emailLists.name })
        .from(emailLists)
        .where(eq(emailLists.tenantId, tenantId))
        .orderBy(emailLists.name) : [],
      permissions["templates.view"] ? db
        .select({
          id: templates.id,
          name: templates.name,
          subjectLine: templates.subjectLine,
          body: templates.body,
        })
        .from(templates)
        .where(and(eq(templates.tenantId, tenantId), eq(templates.isActive, true)))
        .orderBy(templates.name) : [],
    ]);
    res.json({
      lists,
      templates: activeTemplates,
      fromName: business.name,
      fromEmail: (await customerFromAddress(tenantId)) ?? senderAddress(),
      replyTo: email,
    });
  }),
);

type Audience = z.infer<typeof audienceSchema>;
type Recipient = {
  id: string | null;
  email: string;
  firstName: string | null;
  lastName: string | null;
  shopId: string | null;
};

async function resolveAudience(tenantId: string, shopId: string | null, { list, to }: Audience) {
  if (
    shopId &&
    !(await db.query.shops.findFirst({
      where: and(eq(shops.id, shopId), eq(shops.tenantId, tenantId)),
      columns: { id: true },
    }))
  )
    return null;
  if (
    list &&
    list !== "all" &&
    !(await db.query.emailLists.findFirst({
      where: and(eq(emailLists.id, list), eq(emailLists.tenantId, tenantId)),
      columns: { id: true },
    }))
  )
    return null;

  const manual = Array.from(new Set(to));
  const email = sql<string>`lower(trim(${emailContacts.email}))`;
  const members = db
    .select({ id: contactListMemberships.contactId })
    .from(contactListMemberships)
    .where(and(eq(contactListMemberships.tenantId, tenantId), eq(contactListMemberships.listId, list)));
  // Look up manual addresses across the tenant so a contact in another shop
  // cannot be treated as a brand new, opted-in contact.
  const contacts = await db
    .select({
      id: emailContacts.id,
      email,
      shopId: emailContacts.shopId,
      firstName: emailContacts.firstName,
      lastName: emailContacts.lastName,
      status: emailContacts.status,
      marketing: emailContacts.prefMarketing,
    })
    .from(emailContacts)
    .where(
      and(
        eq(emailContacts.tenantId, tenantId),
        or(
          inArray(email, manual),
          list
            ? and(
                shopId ? eq(emailContacts.shopId, shopId) : undefined,
                list === "all" ? sql`true` : inArray(emailContacts.id, members),
              )
            : undefined,
        ),
      ),
    );

  const recipients = new Map<string, Recipient>();
  const excluded = new Set<string>();
  for (const address of manual) {
    recipients.set(address, { id: null, email: address, firstName: null, lastName: null, shopId });
  }
  for (const c of contacts) {
    if (
      (shopId && c.shopId !== shopId) ||
      c.status !== "active" ||
      !c.marketing ||
      !composeAddress.safeParse(c.email).success
    ) {
      excluded.add(c.email);
    } else {
      recipients.set(c.email, c);
    }
  }
  const suppressed = await db
    .select({ email: bouncedEmails.email })
    .from(bouncedEmails)
    .where(
      and(
        eq(bouncedEmails.isActive, true),
        inArray(sql`lower(trim(${bouncedEmails.email}))`, Array.from(recipients.keys())),
      ),
    );
  for (const row of suppressed) excluded.add(row.email.trim().toLowerCase());
  excluded.forEach((address) => recipients.delete(address));
  const rows = Array.from(recipients.values()).sort((a, b) => a.email.localeCompare(b.email));
  const summary = {
    excludedManual: manual.filter((address) => excluded.has(address)),
    count: rows.length,
    excluded: excluded.size,
    newContacts: rows.filter((row) => !row.id).length,
    revision: createHash("sha256")
      .update(JSON.stringify([tenantId, shopId, list, rows]))
      .digest("hex"),
  };
  return { rows, summary };
}

composeRoutes.post(
  "/audience",
  requirePermission("emails.send"),
  requireTrustedOrigin,
  composeAudienceRateLimiter,
  asyncHandler(async (req, res) => {
    const input = audienceSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ message: "Invalid recipients" });
    const audience = await resolveAudience(req.user.tenantId, req.shopId, input.data);
    if (!audience) return res.status(404).json({ message: "Shop or contact list no longer available" });
    res.json(audience.summary);
  }),
);

composeRoutes.post(
  "/send",
  requireTrustedOrigin,
  requirePermission("emails.send"),
  requirePermission("contacts.edit"),
  composeSendRateLimiter,
  (req, res, next) =>
    emailAttachmentUpload(req, res, (error) => {
      if (error) return res.status(400).json({ message: handleEmailAttachmentError(error) });
      next();
    }),
  asyncHandler(async (req, res) => {
    let payload;
    try {
      payload = JSON.parse(req.body.message);
    } catch {
      return res.status(400).json({ message: "Invalid message" });
    }
    const parsed = submissionSchema.safeParse(payload);
    if (!parsed.success) return res.status(400).json({ message: "Check the message and email addresses" });
    const input = parsed.data;
    const { tenantId, id: userId } = req.user;
    const files: Express.Multer.File[] = req.files || [];
    const check = validateAttachmentContent(files);
    if (!check.valid || files.reduce((n, f) => n + f.size, 0) > attachmentBytes) {
      return res.status(400).json({ message: check.error || "Attachments exceed 10 MB" });
    }
    const attachments = filesToBase64Attachments(files);
    const content = sanitizeEmailHtml(input.content);
    if (!content.replace(/<[^>]*>|&nbsp;/gi, "").trim() && !/<img\b[^>]*\bsrc="https?:\/\//i.test(content)) {
      return res.status(400).json({ message: "Message is empty" });
    }
    const sender = await deliverySender(tenantId);
    if (input.fromEmail !== (sender.address ?? senderAddress()))
      return res.status(400).json({ message: "Refresh the sender address" });
    const business = await getCustomerEmailBusiness(tenantId);
    const shop = await db.query.shops.findFirst({
      where: and(eq(shops.tenantId, tenantId), req.shopId ? eq(shops.id, req.shopId) : eq(shops.isDefault, true)),
      columns: { operatingHours: true },
    });
    const message: ComposeEnvelope = {
      content,
      subject: input.subject,
      // The From name is always the registered company name, never client input.
      fromName: business.name.replace(/[\r\n]+/g, " "),
      fromEmail: input.fromEmail,
      replyTo: input.replyTo,
      tags: input.tags,
      companyName: business.name,
      phone: business.phone,
      address: business.address,
      operatingHours: shop?.operatingHours,
    };
    const isTest = input.mode === "test";
    const baseUrl =
      process.env.BASE_URL ||
      process.env.API_URL ||
      (process.env.NODE_ENV === "production" ? "" : "http://localhost:5002");
    if (!isTest && (!/^https?:\/\//i.test(baseUrl) || !URL.canParse(baseUrl))) {
      return res.status(503).json({ message: "A public URL is required for unsubscribe links." });
    }
    const audience = await resolveAudience(
      tenantId,
      req.shopId,
      isTest ? { list: "", to: [input.testEmail] } : input,
    );
    if (!audience?.rows.length) return res.status(400).json({ message: "No eligible recipients" });
    const { rows, summary } = audience;
    if (!isTest && input.revision !== summary.revision) {
      return res.status(409).json({ message: "Recipients changed. Review the updated count and try again." });
    }
    const scheduled = !isTest && input.scheduledFor ? new Date(input.scheduledFor) : undefined;
    if (scheduled && scheduled.getTime() <= Date.now())
      return res.status(400).json({ message: "Choose a future time" });
    if (
      !isTest &&
      summary.newContacts &&
      (!input.addContacts || !(await getEffectivePermissions(req.user.role, tenantId))["contacts.create"])
    ) {
      return res
        .status(403)
        .json({
          message: "Adding new recipients requires permission to create contacts and confirmation of consent.",
        });
    }
    try {
      await storage.validateEmailSending(tenantId, rows.length);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Email sending limit"))
        return res.status(403).json({ message: error.message });
      throw error;
    }

    const sendRow = (row: Recipient) => ({
      id: randomUUID(),
      tenantId,
      shopId: row.shopId,
      contactId: row.id,
      recipientEmail: row.email,
      recipientName: [row.firstName, row.lastName].filter(Boolean).join(" ") || row.email,
      senderEmail: message.fromEmail,
      senderName: message.fromName,
      subject: composeSubject(message, row),
      emailType: isTest ? "other" : "promotional",
      provider: customerBackend().name,
      status: "pending",
      sendAttempts: isTest ? 1 : 0,
    });
    if (isTest) {
      const { sendEmailNow } = await import("../../../src/trigger/email");
      const row = sendRow(rows[0]);
      await db.insert(emailSends).values(row);
      const result = await sendEmailNow(
        {
          ...renderComposeMessage(message, rows[0]),
          to: row.recipientEmail,
          attachments,
        },
        { sender, updateTrackingStatus: false, idempotencyKey: `compose/${row.id}` },
      );
      await db
        .update(emailSends)
        .set({
          status: result.success ? "sent" : "failed",
          sentAt: result.success ? new Date() : null,
          provider: result.provider,
          providerMessageId: result.emailId,
          updatedAt: new Date(),
        })
        .where(eq(emailSends.id, row.id));
      if (!result.success) return res.status(502).json({ message: "Test delivery failed" });
      return res.json({ count: 1 });
    }

    const idempotencyKey = `compose:${tenantId}:${userId}:${input.requestId}`;
    const shopId = summary.newContacts ? await resolveShopId(req.shopId, tenantId) : req.shopId;
    const job = await db.transaction(async (tx) => {
      const [record] = await tx
        .insert(triggerTasks)
        .values({
          taskId: "send-composed-email",
          idempotencyKey,
          tenantId,
          shopId: req.shopId,
          relatedType: "bulk_email",
          scheduledFor: scheduled,
          status: "pending",
          payload: JSON.stringify({ userId, subject: input.subject, count: rows.length, tags: input.tags }),
        })
        .onConflictDoNothing()
        .returning({ id: triggerTasks.id });
      if (!record) return null;
      const additions = rows.filter((row) => !row.id);
      for (let i = 0; i < additions.length; i += 500) {
        const newRows = additions.slice(i, i + 500);
        const created = await tx
          .insert(emailContacts)
          .values(
            newRows.map((row) => ({
              tenantId,
              shopId,
              email: row.email,
              addedByUserId: userId,
              consentGiven: true,
              prefNewsletters: false,
              prefCustomerEngagement: false,
              prefSurveysForms: false,
              consentMethod: "manual_add",
              consentDate: new Date(),
              consentIpAddress: req.ip,
            })),
          )
          .returning({ id: emailContacts.id, email: emailContacts.email });
        const ids = new Map(created.map((c) => [c.email, c.id]));
        for (const row of newRows) {
          row.id = ids.get(row.email)!;
          row.shopId = shopId;
        }
      }
      const ids: string[] = [];
      for (let i = 0; i < rows.length; i += 500) {
        const sends = rows.slice(i, i + 500).map(sendRow);
        await tx.insert(emailSends).values(sends);
        ids.push(...sends.map((row) => row.id));
      }
      return { id: record.id, ids };
    });
    if (!job)
      return res
        .status(409)
        .json({ message: "This submission was already processed. Check delivery history before sending again." });

    let handle;
    try {
      handle = await tasks.trigger<typeof composeEmailTask>(
        "send-composed-email",
        {
          tenantId,
          message,
          attachments,
          ids: job.ids,
          jobId: job.id,
          baseUrl,
        },
        { delay: scheduled, idempotencyKey },
      );
    } catch (error) {
      console.error(
        "[Compose] Queue submission failed",
        job.id,
        error instanceof Error ? error.name : "Unknown error",
      );
      await db.update(triggerTasks).set({ status: "failed" }).where(eq(triggerTasks.id, job.id));
      await db
        .update(emailSends)
        .set({ status: "failed" })
        .where(
          and(eq(emailSends.status, "pending"), eq(emailSends.sendAttempts, 0), inArray(emailSends.id, job.ids)),
        );
      return res.status(503).json({ message: "Campaign could not be queued. Review contacts before retrying." });
    }
    // Once Trigger has accepted the job, a tracking error must not prompt a second send.
    await db
      .update(triggerTasks)
      .set({ status: "triggered", runId: handle.id, triggeredAt: new Date() })
      .where(and(eq(triggerTasks.id, job.id), eq(triggerTasks.status, "pending")))
      .catch(() => console.error("[Compose] Failed to save run ID", job.id, handle.id));
    res.status(202).json({ count: rows.length });
  }),
);
