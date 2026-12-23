import { v } from "convex/values";
import { internalQuery, internalMutation } from "./_generated/server";

// Missing archive flags also include existing data. False quarantines rows without a SQL owner.
// A later change clears the flag and increments version to invalidate any outstanding receipt.
export const readBatch = internalQuery({
  args: {},
  handler: async (ctx) => {
    const stats = await ctx.db
      .query("trackedEmailStats")
      .withIndex("by_archive", (q) => q.eq("sendType", "newsletter").eq("archived", undefined))
      .take(100);
    const sends = await ctx.db
      .query("trackedEmailSends")
      .withIndex("by_archive", (q) => q.eq("sendType", "newsletter").eq("archived", undefined))
      .take(100);
    const events = await ctx.db
      .query("trackedEmailEvents")
      .withIndex("by_archive", (q) => q.eq("sendType", "newsletter").eq("archived", undefined))
      .filter((q) => q.eq(q.field("excluded"), undefined))
      .take(100);
    return { stats, sends, events };
  },
});

const receipt = { version: v.number(), stored: v.boolean() };
export const acknowledge = internalMutation({
  args: {
    stats: v.array(v.object({ id: v.id("trackedEmailStats"), ...receipt })),
    sends: v.array(v.object({ id: v.id("trackedEmailSends"), ...receipt })),
    events: v.array(v.object({ id: v.id("trackedEmailEvents"), stored: v.boolean() })),
  },
  handler: async (ctx, { stats, sends, events }) => {
    if (Math.max(stats.length, sends.length, events.length) > 100) throw new Error("Oversized receipt");
    for (const { id, stored, version } of [...stats, ...sends]) {
      const row = await ctx.db.get(id);
      if (row?.sendType === "newsletter" && (row.version ?? 0) === version && row.archived === undefined) {
        await ctx.db.patch(id, { archived: stored });
      }
    }
    for (const { id, stored } of events) {
      const row = await ctx.db.get(id);
      if (row?.sendType === "newsletter" && row.archived === undefined)
        await ctx.db.patch(id, { archived: stored });
    }
  },
});

// Retain one-time event markers, send summaries and all unacknowledged data.
// Opt in on the Convex deployment only after checking the PostgreSQL archive.
export const prune = internalMutation({
  args: {},
  handler: async (ctx) => {
    const days = Number(process.env.CONVEX_EVENT_RETENTION_DAYS);
    if (!Number.isSafeInteger(days) || days < 30) return 0;
    const cutoff = Date.now() - days * 86400000;
    let removed = 0;
    for (const type of ["opened", "clicked", "reacted"]) {
      const rows = await ctx.db
        .query("trackedEmailEvents")
        .withIndex("by_archive", (q) =>
          q.eq("sendType", "newsletter").eq("archived", true).eq("eventType", type).lt("_creationTime", cutoff),
        )
        .take(100);
      for (const event of rows) await ctx.db.delete(event._id);
      removed += rows.length;
    }
    return removed;
  },
});
