import { internalQuery } from "./_generated/server";
import { v } from "convex/values";

/**
 * Export queries for syncing Convex data to PostgreSQL.
 * Uses cursor-based pagination to avoid unbounded memory usage.
 */

const DEFAULT_EXPORT_PAGE_SIZE = 500;
const MAX_EXPORT_PAGE_SIZE = 2000;

function getPageSize(limit?: number) {
  if (!limit) return DEFAULT_EXPORT_PAGE_SIZE;
  return Math.min(Math.max(Math.floor(limit), 1), MAX_EXPORT_PAGE_SIZE);
}

export const exportAllSends = internalQuery({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.query("newsletterSends").paginate({
      cursor: args.cursor ?? null,
      numItems: getPageSize(args.limit),
    });
  },
});

export const exportAllEvents = internalQuery({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.query("newsletterEvents").paginate({
      cursor: args.cursor ?? null,
      numItems: getPageSize(args.limit),
    });
  },
});

export const exportAllStats = internalQuery({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.query("newsletterStats").paginate({
      cursor: args.cursor ?? null,
      numItems: getPageSize(args.limit),
    });
  },
});

// Unified trackedEmail* exports. New data (newsletter + individual) flows here.
// Use these in place of the legacy newsletter* exports above once migration completes.
export const exportAllTrackedSends = internalQuery({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.query("trackedEmailSends").paginate({
      cursor: args.cursor ?? null,
      numItems: getPageSize(args.limit),
    });
  },
});

export const exportAllTrackedEvents = internalQuery({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.query("trackedEmailEvents").paginate({
      cursor: args.cursor ?? null,
      numItems: getPageSize(args.limit),
    });
  },
});

export const exportAllTrackedStats = internalQuery({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.query("trackedEmailStats").paginate({
      cursor: args.cursor ?? null,
      numItems: getPageSize(args.limit),
    });
  },
});
