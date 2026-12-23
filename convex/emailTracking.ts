import { v, type Infer } from "convex/values";
import { internalQuery, internalMutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { internal } from "./_generated/api";

type Send = Doc<"trackedEmailSends">;
type Stats = Doc<"trackedEmailStats">;
const statsFor = (ctx: QueryCtx, campaignId: string) =>
  ctx.db
    .query("trackedEmailStats")
    .withIndex("by_campaign", (q) => q.eq("campaignId", campaignId))
    .unique();

const dirty = (row: { version?: number }) => ({ archived: undefined, version: (row.version ?? 0) + 1 });

const counters = [
  "sent",
  "queued",
  "delivered",
  "opened",
  "uniqueOpens",
  "clicked",
  "uniqueClicks",
  "bounced",
  "complained",
  "failed",
  "suppressed",
  "unsubscribed",
] as const;

async function apply(ctx: MutationCtx, stats: Stats, deltas: Record<string, number>) {
  const patch: Partial<Stats> = { ...dirty(stats), lastEventAt: Date.now() };
  for (const name of counters) {
    if (!deltas[name]) continue;
    // The sender's final snapshot supersedes queued, sent and synchronous failures.
    if (stats.status === "completed" && ["sent", "queued", "failed"].includes(name)) continue;
    patch[name] = Math.max(0, (stats[name] ?? 0) + deltas[name]);
  }
  // A provider failure after acceptance is independent of the sender's snapshot.
  if (deltas.providerFailed) {
    patch.providerFailed = (stats.providerFailed ?? 0) + deltas.providerFailed;
    patch.failed = (patch.failed ?? stats.failed) + deltas.providerFailed;
  }
  await ctx.db.patch(stats._id, patch);
}

// Compatibility with jobs scheduled before the batch writer rolled out.
export const applyStatsDelta = internalMutation({
  args: { campaignId: v.string(), deltas: v.record(v.string(), v.number()) },
  handler: async (ctx, { campaignId, deltas }) => {
    const stats = await statsFor(ctx, campaignId);
    if (stats) await apply(ctx, stats, deltas);
  },
});

const pending = (ctx: QueryCtx, campaignId: string) =>
  ctx.db.query("pendingStats").withIndex("by_campaign", (q) => q.eq("campaignId", campaignId));

// The first item starts a drain. Enqueue, scheduling and removing applied deltas
// are transactional, including a concurrent enqueue when the queue empties.
async function enqueue(ctx: MutationCtx, send: Send, deltas: Record<string, number>) {
  const { tenantId, campaignId } = send;
  const first = await pending(ctx, campaignId).first();
  await ctx.db.insert("pendingStats", { campaignId, tenantId, deltas });
  if (!first) await ctx.scheduler.runAfter(1000, internal.emailTracking.flushStats, { campaignId });
}

export const flushStats = internalMutation({
  args: { campaignId: v.string() },
  handler: async (ctx, { campaignId }) => {
    const rows = await pending(ctx, campaignId).take(250);
    if (!rows.length) return;
    const stats = await statsFor(ctx, campaignId);
    if (!stats) throw new Error("Missing campaign for queued stats");
    const totals: Record<string, number> = {};
    for (const row of rows) {
      if (row.tenantId !== stats.tenantId) throw new Error("Campaign mismatch");
      for (const [name, value] of Object.entries(row.deltas)) totals[name] = (totals[name] ?? 0) + value;
      await ctx.db.delete(row._id);
    }
    await apply(ctx, stats, totals);
    if (rows.length === 250) await ctx.scheduler.runAfter(0, internal.emailTracking.flushStats, { campaignId });
  },
});

const campaign = { tenantId: v.string(), sendType: v.string(), campaignId: v.string() };
const recipient = {
  recipientEmail: v.string(),
  recipientId: v.optional(v.string()),
  recipientName: v.optional(v.string()),
  providerMessageId: v.optional(v.string()),
  status: v.union(v.literal("queued"), v.literal("sent"), v.literal("failed"), v.literal("suppressed")),
  error: v.optional(v.string()),
};
const batch = { ...campaign, groupUUID: v.optional(v.string()) };
const sendArgs = v.object({ ...batch, ...recipient });

async function initialize(ctx: MutationCtx, args: Infer<typeof initArgs>) {
  const existing = await statsFor(ctx, args.campaignId);
  if (existing) {
    if (existing.tenantId !== args.tenantId || existing.sendType !== args.sendType)
      throw new Error("Campaign mismatch");
    // Replayed initialization must not zero out counters or reopen a completed campaign.
    if (existing.status !== "completed" && existing.totalRecipients !== args.totalRecipients) {
      await ctx.db.patch(existing._id, {
        ...dirty(existing),
        totalRecipients: args.totalRecipients,
        queued: Math.max(0, existing.queued + args.totalRecipients - existing.totalRecipients),
      });
    }
    return existing._id;
  }
  return ctx.db.insert("trackedEmailStats", {
    ...args,
    status: "sending",
    queued: args.totalRecipients,
    sent: 0,
    delivered: 0,
    opened: 0,
    uniqueOpens: 0,
    clicked: 0,
    uniqueClicks: 0,
    bounced: 0,
    complained: 0,
    failed: 0,
    suppressed: 0,
    unsubscribed: 0,
    startedAt: Date.now(),
  });
}
const initArgs = v.object({ ...campaign, totalRecipients: v.number(), shopId: v.optional(v.string()) });
export const initEmailCampaign = internalMutation({ args: initArgs, handler: initialize });

function contribution(s?: Send) {
  return {
    totalSends: Number(!!s),
    sent: Number(!!s && !["queued", "failed", "suppressed"].includes(s.status)),
    opened: Number(!!s?.firstOpenedAt),
    clicked: Number(!!s?.firstClickedAt),
    bounced: Number(s?.status === "bounced"),
    totalOpens: s?.openCount ?? 0,
    totalClicks: s?.clickCount ?? 0,
  };
}

const engagement = (ctx: QueryCtx, tenantId: string, email: string) =>
  ctx.db
    .query("recipientEngagement")
    .withIndex("by_recipient", (q) => q.eq("tenantId", tenantId).eq("recipientEmail", email))
    .unique();

function accumulate(
  totals: ReturnType<typeof contribution> & { lastActivityAt?: number },
  after: Send,
  before?: Send,
) {
  const prior = contribution(before);
  const next = contribution(after);
  for (const key of Object.keys(next) as (keyof typeof next)[]) totals[key] += next[key] - prior[key];
  const time = after.lastOpenedAt ?? after.deliveredAt ?? after.sentAt;
  if (time && time > (totals.lastActivityAt ?? 0)) totals.lastActivityAt = time;
}

async function countSend(ctx: MutationCtx, after: Send, before?: Send) {
  const { tenantId, recipientEmail } = after;
  const row = await engagement(ctx, tenantId, recipientEmail);
  const totals = row ?? { tenantId, recipientEmail, ...contribution() };
  accumulate(totals, after, before?.counted ? before : undefined);
  if (row) {
    const { _id, _creationTime, ...values } = row;
    await ctx.db.patch(_id, values);
  } else await ctx.db.insert("recipientEngagement", totals);
}

// Backfill old sends once in bounded, replay-safe pages. New writes update the same summary atomically.
export const backfillEngagement = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("trackedEmailSends").paginate({ cursor: cursor ?? null, numItems: 100 });
    for (const row of page.page) {
      if (row.counted) continue;
      await countSend(ctx, row);
      await ctx.db.patch(row._id, { counted: true });
    }
    if (!page.isDone)
      await ctx.scheduler.runAfter(0, internal.emailTracking.backfillEngagement, { cursor: page.continueCursor });
  },
});

async function writeSends(ctx: MutationCtx, rows: Infer<typeof sendArgs>[]) {
  if (!rows.length || rows.length > 100) throw new Error("Expected 1–100 recipients");
  const { campaignId, tenantId, sendType } = rows[0];
  const stats = await statsFor(ctx, campaignId);
  if (!stats || stats.tenantId !== tenantId || stats.sendType !== sendType) throw new Error("Invalid campaign");
  const ids = [];
  const deltas: Record<string, number> = {};
  for (const row of rows) {
    const existing = await ctx.db
      .query("trackedEmailSends")
      .withIndex("by_campaign_recipient", (q) =>
        q.eq("campaignId", campaignId).eq("recipientEmail", row.recipientEmail),
      )
      .unique();
    if (existing) {
      if (existing.tenantId !== tenantId || existing.sendType !== sendType) throw new Error("Send mismatch");
      if (row.providerMessageId && !existing.providerMessageId) {
        await ctx.db.patch(existing._id, { providerMessageId: row.providerMessageId, ...dirty(existing) });
      }
      ids.push(existing._id);
      continue;
    }
    const now = Date.now();
    const id = await ctx.db.insert("trackedEmailSends", {
      ...row,
      sentAt: row.status === "sent" ? now : undefined,
      openCount: 0,
      clickCount: 0,
      counted: true,
    });
    ids.push(id);
    await countSend(ctx, (await ctx.db.get(id))!);
    await ctx.db.insert("trackedEmailEvents", {
      tenantId,
      campaignId,
      sendType,
      trackedSendId: id,
      recipientEmail: row.recipientEmail,
      providerMessageId: row.providerMessageId,
      eventType: row.status,
      occurredAt: now,
    });
    if (row.status !== "queued") {
      deltas[row.status] = (deltas[row.status] ?? 0) + 1;
      deltas.queued = (deltas.queued ?? 0) - 1;
    }
  }
  if (Object.keys(deltas).length) {
    await apply(ctx, stats, deltas);
    if (sendType === "individual" && stats.queued + deltas.queued <= 0) {
      await ctx.db.patch(stats._id, { status: "completed", completedAt: Date.now() });
    }
  }
  return ids;
}

export const trackEmailSend = internalMutation({
  args: sendArgs,
  handler: async (ctx, row) => (await writeSends(ctx, [row]))[0],
});

export const trackEmailBatch = internalMutation({
  args: {
    ...batch,
    recipients: v.array(v.object(recipient)),
    totalRecipients: v.optional(v.number()),
    shopId: v.optional(v.string()),
  },
  handler: async (ctx, { recipients, totalRecipients, shopId, ...common }) => {
    const { tenantId, campaignId, sendType } = common;
    if (totalRecipients !== undefined && !(await statsFor(ctx, campaignId))) {
      await initialize(ctx, { tenantId, campaignId, sendType, totalRecipients, shopId });
    }
    await writeSends(
      ctx,
      recipients.map((row) => ({ ...common, ...row })),
    );
  },
});

const eventFields = { eventType: v.string(), metadata: v.optional(v.any()), eventKey: v.optional(v.string()) };
const incoming = v.object({
  ...eventFields,
  providerMessageId: v.string(),
  recipientEmail: v.string(),
  occurredAt: v.number(),
});
type Incoming = Infer<typeof incoming>;

function tag(metadata: any, name: string) {
  const tags = metadata?.tags;
  const value = Array.isArray(tags) ? tags.find((t) => t?.name === name)?.value : tags?.[name];
  return Array.isArray(value) ? value[0] : value;
}

async function resolve(ctx: MutationCtx, event: Incoming) {
  // Provider IDs can be shared by CC recipients. Never infer identity from an address alone.
  const matches = await ctx.db
    .query("trackedEmailSends")
    .withIndex("by_provider_message", (q) => q.eq("providerMessageId", event.providerMessageId))
    .take(101);
  if (matches.length > 100) return null;
  const exact = matches.filter(
    (s) => s.recipientEmail.trim().toLowerCase() === event.recipientEmail.trim().toLowerCase(),
  );
  if (exact.length !== 1) return null;
  const send = exact[0];
  for (const [key, value] of [
    ["tenantId", send.tenantId],
    ["newsletterId", send.campaignId],
    ["groupUUID", send.groupUUID],
    ["recipientId", send.recipientId],
  ] as const) {
    const hint = tag(event.metadata, key);
    if (hint && hint !== value) return null;
  }
  return send;
}

const retryDelays = [1000, 5000, 15000, 60000, 300000, 900000];
export const ingestWebhook = internalMutation({
  args: { ...incoming.fields, attempt: v.optional(v.number()) },
  handler: async (ctx, { attempt = 0, ...event }) => {
    const send = await resolve(ctx, event);
    if (send) {
      await recordEvent(ctx, send, event);
    } else if (attempt < retryDelays.length) {
      await ctx.scheduler.runAfter(retryDelays[attempt], internal.emailTracking.ingestWebhook, {
        ...event,
        attempt: attempt + 1,
      });
    } else {
      await ctx.db.insert("unmatchedWebhooks", { ...event, reason: "No unambiguous matching send" });
      console.warn("Unmatched provider event after retries", event.eventType);
    }
  },
});

export const replayWebhook = internalMutation({
  args: { id: v.id("unmatchedWebhooks") },
  handler: async (ctx, { id }) => {
    const row = await ctx.db.get(id);
    if (!row) return;
    const send = await resolve(ctx, row);
    if (!send) throw new Error("Still unmatched");
    await recordEvent(ctx, send, row);
    await ctx.db.delete(id);
  },
});

export const trackEmailEvent = internalMutation({
  args: { ...campaign, ...eventFields, recipientEmail: v.string(), providerMessageId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const send = await ctx.db
      .query("trackedEmailSends")
      .withIndex("by_campaign_recipient", (q) =>
        q.eq("campaignId", args.campaignId).eq("recipientEmail", args.recipientEmail),
      )
      .unique();
    if (
      !send ||
      send.tenantId !== args.tenantId ||
      send.sendType !== args.sendType ||
      (args.providerMessageId && args.providerMessageId !== send.providerMessageId)
    )
      return null;
    return recordEvent(ctx, send, { ...args, occurredAt: Date.now() });
  },
});

const oneTime = new Set(["delivered", "sent", "bounced", "complained", "failed", "suppressed", "unsubscribed"]);

async function recordEvent(
  ctx: MutationCtx,
  sendRecord: Send,
  args: Pick<Incoming, "eventType" | "eventKey" | "metadata" | "occurredAt">,
) {
  const now = args.occurredAt;
  const { tenantId, campaignId, sendType, recipientEmail, providerMessageId } = sendRecord;
  if (oneTime.has(args.eventType)) {
    const existing = await ctx.db
      .query("trackedEmailEvents")
      .withIndex("by_recipient_campaign_event", (q) =>
        q.eq("recipientEmail", recipientEmail).eq("campaignId", campaignId).eq("eventType", args.eventType),
      )
      .filter((q) => q.eq(q.field("excluded"), undefined))
      .first();
    if (existing) return existing._id;
  } else if (args.eventKey) {
    const existing = await ctx.db
      .query("trackedEmailEvents")
      .withIndex("by_key", (q) => q.eq("trackedSendId", sendRecord._id).eq("eventKey", args.eventKey))
      .filter((q) => q.eq(q.field("excluded"), undefined))
      .first();
    if (existing) return existing._id;
  }
  const eventId = await ctx.db.insert("trackedEmailEvents", {
    tenantId,
    campaignId,
    sendType,
    recipientEmail,
    providerMessageId,
    trackedSendId: sendRecord._id,
    eventKey: args.eventKey,
    eventType: args.eventType,
    occurredAt: now,
    metadata: args.metadata,
  });
  const sendUpdates: Partial<Send> = {};

  switch (args.eventType) {
    case "sent":
      if (sendRecord.status === "queued") {
        sendUpdates.status = "sent";
      }
      if (!sendRecord.sentAt) sendUpdates.sentAt = now;
      break;
    case "delivered":
      if (!sendRecord.firstOpenedAt && !sendRecord.firstClickedAt) sendUpdates.status = "delivered";
      sendUpdates.deliveredAt = now;
      if (!sendRecord.sentAt) sendUpdates.sentAt = now;
      break;
    case "opened":
      sendUpdates.status = sendRecord.status === "clicked" ? "clicked" : "opened";
      sendUpdates.openCount = sendRecord.openCount + 1;
      sendUpdates.firstOpenedAt = Math.min(now, sendRecord.firstOpenedAt ?? now);
      sendUpdates.lastOpenedAt = Math.max(now, sendRecord.lastOpenedAt ?? 0);
      break;
    case "clicked":
      sendUpdates.status = "clicked";
      sendUpdates.clickCount = sendRecord.clickCount + 1;
      if (!sendRecord.firstClickedAt) sendUpdates.firstClickedAt = now;
      if (!sendRecord.firstOpenedAt) {
        sendUpdates.firstOpenedAt = now;
        sendUpdates.lastOpenedAt = Math.max(now, sendRecord.lastOpenedAt ?? 0);
        sendUpdates.openCount = sendRecord.openCount + 1;
      }
      break;
    case "bounced":
      sendUpdates.status = "bounced";
      break;
    case "complained":
      sendUpdates.status = "complained";
      break;
    case "suppressed":
      sendUpdates.status = "suppressed";
      sendUpdates.error = args.metadata?.message || args.metadata?.type || "Suppressed by Resend";
      break;
    case "unsubscribed":
      break;
    case "failed":
      sendUpdates.status = "failed";
      sendUpdates.error = args.metadata?.error || "Unknown error";
      break;
  }

  if (Object.keys(sendUpdates).length > 0) {
    await countSend(ctx, { ...sendRecord, ...sendUpdates }, sendRecord);
    await ctx.db.patch(sendRecord._id, { ...sendUpdates, counted: true, ...dirty(sendRecord) });
  }

  const deltas: Record<string, number> = {};

  switch (args.eventType) {
    case "sent":
      if (sendRecord.status === "queued") {
        deltas.sent = 1;
        deltas.queued = -1;
      }
      break;
    case "delivered":
      deltas.delivered = 1;
      if (sendRecord.status === "queued") {
        deltas.sent = 1;
        deltas.queued = -1;
      }
      break;
    case "opened":
      deltas.opened = 1;
      if (!sendRecord.firstOpenedAt) {
        deltas.uniqueOpens = 1;
      }
      break;
    case "clicked":
      deltas.clicked = 1;
      if (!sendRecord.firstClickedAt) {
        deltas.uniqueClicks = 1;
      }
      if (!sendRecord.firstOpenedAt) {
        deltas.opened = (deltas.opened ?? 0) + 1;
        deltas.uniqueOpens = 1;
      }
      break;
    case "bounced":
      deltas.bounced = 1;
      break;
    case "complained":
      deltas.complained = 1;
      break;
    case "suppressed":
      deltas.suppressed = 1;
      break;
    case "unsubscribed":
      deltas.unsubscribed = 1;
      break;
    case "failed":
      deltas.providerFailed = 1;
      break;
  }

  if (Object.keys(deltas).length) await enqueue(ctx, sendRecord, deltas);
  return eventId;
}

export const completeEmailCampaign = internalMutation({
  args: {
    campaignId: v.string(),
    sentCount: v.number(),
    failedCount: v.number(),
  },
  handler: async (ctx, args) => {
    const stats = await ctx.db
      .query("trackedEmailStats")
      .withIndex("by_campaign", (q) => q.eq("campaignId", args.campaignId))
      .first();

    if (!stats) throw new Error("Campaign not initialized");
    if (stats.status !== "completed") {
      await ctx.db.patch(stats._id, {
        ...dirty(stats),
        status: "completed",
        sent: args.sentCount,
        failed: args.failedCount + (stats.providerFailed ?? 0),
        queued: 0,
        completedAt: Date.now(),
        lastEventAt: Date.now(),
      });
    }
  },
});

// ─── QUERIES ─────────────────────────────────────────────────────────────────

export const getCampaignStats = internalQuery({
  args: { tenantId: v.string(), campaignId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("trackedEmailStats")
      .withIndex("by_campaign", (q) => q.eq("campaignId", args.campaignId))
      .filter((q) => q.and(q.eq(q.field("tenantId"), args.tenantId), q.eq(q.field("sendType"), "newsletter")))
      .first();
  },
});

export const getTenantCampaignStats = internalQuery({
  args: { tenantId: v.string(), sendType: v.literal("newsletter"), campaignIds: v.array(v.string()) },
  handler: async (ctx, { tenantId, campaignIds }) => {
    if (campaignIds.length > 100) throw new Error("Too many campaigns");
    const rows = await Promise.all([...new Set(campaignIds)].map((id) => statsFor(ctx, id)));
    return rows.filter((s): s is Stats => !!s && s.tenantId === tenantId && s.sendType === "newsletter");
  },
});

// The API reconciles outstanding PostgreSQL sends in bounded batches.
// Look up the actual delivery event even after an open or click changed status.
export const getIndividualDeliveries = internalQuery({
  args: { tenantId: v.string(), providerMessageIds: v.array(v.string()) },
  handler: async (ctx, { tenantId, providerMessageIds }) => {
    if (providerMessageIds.length > 100) throw new Error("Too many provider IDs");
    const events = await Promise.all(
      providerMessageIds.map((providerMessageId) =>
        ctx.db
          .query("trackedEmailEvents")
          .withIndex("by_provider_event", (q) => q.eq("providerMessageId", providerMessageId))
          .filter((q) =>
            q.and(
              q.eq(q.field("tenantId"), tenantId),
              q.eq(q.field("sendType"), "individual"),
              q.eq(q.field("excluded"), undefined),
              q.or(
                q.eq(q.field("eventType"), "delivered"),
                q.eq(q.field("eventType"), "failed"),
                q.eq(q.field("eventType"), "suppressed"),
              ),
            ),
          )
          .first(),
      ),
    );
    return events.flatMap((event) =>
      event
        ? [
            {
              _id: event._id,
              tenantId: event.tenantId,
              campaignId: event.campaignId,
              providerMessageId: event.providerMessageId,
              occurredAt: event.occurredAt,
              eventType: event.eventType,
              sendType: event.sendType,
              metadata: { error: event.metadata?.error, message: event.metadata?.message },
            },
          ]
        : [],
    );
  },
});

export const getTenantEventPage = internalQuery({
  args: { tenantId: v.string(), sendType: v.optional(v.string()), cursor: v.optional(v.string()) },
  handler: async (ctx, { tenantId, sendType, cursor }) => {
    const events = ctx.db.query("trackedEmailEvents");
    const query = sendType
      ? events.withIndex("by_tenant_sendtype", (q) => q.eq("tenantId", tenantId).eq("sendType", sendType))
      : events.withIndex("by_tenant", (q) => q.eq("tenantId", tenantId));
    const result = await query.filter((q) => q.eq(q.field("excluded"), undefined)).order("desc").paginate({ cursor: cursor ?? null, numItems: 50 });
    return { events: result.page, nextCursor: result.isDone ? null : result.continueCursor };
  },
});

export const getTenantRecentEvents = internalQuery({
  args: {
    tenantId: v.string(),
    sendType: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 25;
    if (args.sendType) {
      return await ctx.db
        .query("trackedEmailEvents")
        .withIndex("by_tenant_sendtype", (q) => q.eq("tenantId", args.tenantId).eq("sendType", args.sendType!))
        .filter((q) => q.eq(q.field("excluded"), undefined))
        .order("desc")
        .take(limit);
    }
    return await ctx.db
      .query("trackedEmailEvents")
      .withIndex("by_tenant", (q) => q.eq("tenantId", args.tenantId))
      .filter((q) => q.eq(q.field("excluded"), undefined))
      .order("desc")
      .take(limit);
  },
});

export const getCampaignSends = internalQuery({
  args: {
    tenantId: v.string(),
    campaignId: v.string(),
    status: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 50;

    if (args.status) {
      return await ctx.db
        .query("trackedEmailSends")
        .withIndex("by_status", (q) => q.eq("campaignId", args.campaignId).eq("status", args.status!))
        .order("desc")
        .filter((q) => q.and(q.eq(q.field("tenantId"), args.tenantId), q.eq(q.field("sendType"), "newsletter")))
        .take(limit);
    }

    return await ctx.db
      .query("trackedEmailSends")
      .withIndex("by_campaign", (q) => q.eq("campaignId", args.campaignId))
      .order("desc")
      .filter((q) => q.and(q.eq(q.field("tenantId"), args.tenantId), q.eq(q.field("sendType"), "newsletter")))
      .take(limit);
  },
});

export const getCampaignEvents = internalQuery({
  args: {
    tenantId: v.string(),
    campaignId: v.string(),
    eventType: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 50;

    if (args.eventType) {
      return await ctx.db
        .query("trackedEmailEvents")
        .withIndex("by_type", (q) => q.eq("campaignId", args.campaignId).eq("eventType", args.eventType!))
        .filter((q) => q.eq(q.field("excluded"), undefined))
        .order("desc")
        .filter((q) => q.and(q.eq(q.field("tenantId"), args.tenantId), q.eq(q.field("sendType"), "newsletter")))
        .take(limit);
    }

    return await ctx.db
      .query("trackedEmailEvents")
      .withIndex("by_campaign", (q) => q.eq("campaignId", args.campaignId))
      .filter((q) => q.eq(q.field("excluded"), undefined))
      .order("desc")
      .filter((q) => q.and(q.eq(q.field("tenantId"), args.tenantId), q.eq(q.field("sendType"), "newsletter")))
      .take(limit);
  },
});

export const getEmailTrajectory = internalQuery({
  args: {
    tenantId: v.string(),
    trackedSendId: v.id("trackedEmailSends"),
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const send = await ctx.db.get(args.trackedSendId);
    if (!send || send.tenantId !== args.tenantId || send.sendType !== "newsletter") return null;

    const events = await ctx.db
      .query("trackedEmailEvents")
      .withIndex("by_send", (q) => q.eq("trackedSendId", args.trackedSendId))
      .filter((q) => q.eq(q.field("excluded"), undefined))
      .order("asc")
      .filter((q) => q.and(q.eq(q.field("tenantId"), args.tenantId), q.eq(q.field("sendType"), "newsletter")))
      .paginate({ cursor: args.cursor ?? null, numItems: 100 });

    return { send, events: events.page, nextCursor: events.isDone ? null : events.continueCursor };
  },
});

export const getRecipientEngagement = internalQuery({
  args: { tenantId: v.string(), recipientEmail: v.string() },
  handler: async (ctx, { tenantId, recipientEmail }) => {
    const row = await engagement(ctx, tenantId, recipientEmail);
    const totals = { ...contribution(), lastActivityAt: row?.lastActivityAt };
    if (row)
      for (const key of Object.keys(contribution()) as (keyof ReturnType<typeof contribution>)[])
        totals[key] = row[key];
    // Bridge the deployment window while backfillEngagement indexes historical sends.
    const legacy = await ctx.db
      .query("trackedEmailSends")
      .withIndex("by_recipient", (q) =>
        q.eq("tenantId", tenantId).eq("recipientEmail", recipientEmail).eq("counted", undefined),
      )
      .take(501);
    if (legacy.length > 500) throw new Error("Recipient engagement backfill required");
    for (const send of legacy) accumulate(totals, send);
    return totals;
  },
});

export const getStatusBreakdown = internalQuery({
  args: { tenantId: v.string(), campaignId: v.string() },
  handler: async (ctx, args) => {
    const stats = await ctx.db
      .query("trackedEmailStats")
      .withIndex("by_campaign", (q) => q.eq("campaignId", args.campaignId))
      .filter((q) => q.and(q.eq(q.field("tenantId"), args.tenantId), q.eq(q.field("sendType"), "newsletter")))
      .first();

    if (!stats) return null;

    return {
      campaignId: args.campaignId,
      total: stats.totalRecipients,
      breakdown: {
        queued: stats.queued,
        sent: stats.sent,
        delivered: stats.delivered,
        opened: stats.uniqueOpens,
        clicked: stats.uniqueClicks,
        bounced: stats.bounced,
        complained: stats.complained,
        failed: stats.failed,
        suppressed: stats.suppressed ?? 0,
        unsubscribed: stats.unsubscribed,
      },
      rates: {
        deliveryRate: stats.sent > 0 ? ((stats.delivered / stats.sent) * 100).toFixed(1) : "0",
        openRate: stats.delivered > 0 ? ((stats.uniqueOpens / stats.delivered) * 100).toFixed(1) : "0",
        clickRate: stats.delivered > 0 ? ((stats.uniqueClicks / stats.delivered) * 100).toFixed(1) : "0",
        bounceRate: stats.sent > 0 ? ((stats.bounced / stats.sent) * 100).toFixed(1) : "0",
        suppressionRate:
          stats.totalRecipients > 0 ? (((stats.suppressed ?? 0) / stats.totalRecipients) * 100).toFixed(1) : "0",
      },
    };
  },
});
