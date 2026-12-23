import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { getFunctionName, httpRouter } from "convex/server";
import { resendHealthCheck, resendWebhook, postmarkWebhook, ahasendWebhook } from "./webhookHandlers";

const http = httpRouter();

// Resend health-check (Resend pings this GET endpoint on setup)
http.route({
  path: "/webhooks/resend",
  method: "GET",
  handler: resendHealthCheck,
});

// Resend webhook events (delivered, opened, clicked, bounced, etc.)
http.route({
  path: "/webhooks/resend",
  method: "POST",
  handler: resendWebhook,
});

// Postmark webhook events
http.route({
  path: "/webhooks/postmark",
  method: "POST",
  handler: postmarkWebhook,
});

// AhaSend webhook events (delivered, opened, clicked, bounced, etc.)
http.route({
  path: "/webhooks/ahasend",
  method: "POST",
  handler: ahasendWebhook,
});

// Only trusted backend processes may call these internal functions. Do not
// expose arbitrary function names, exports, migrations or cross-tenant lookups.
const queries = [
  internal.emailTracking.getCampaignStats,
  internal.emailTracking.getTenantCampaignStats,
  internal.emailTracking.getTenantRecentEvents,
  internal.emailTracking.getTenantEventPage,
  internal.emailTracking.getIndividualDeliveries,
  internal.emailTracking.getCampaignSends,
  internal.emailTracking.getCampaignEvents,
  internal.emailTracking.getEmailTrajectory,
  internal.emailTracking.getRecipientEngagement,
  internal.emailTracking.getStatusBreakdown,
];
const mutations = [
  internal.emailTracking.initEmailCampaign,
  internal.emailTracking.trackEmailSend,
  internal.emailTracking.trackEmailBatch,
  internal.emailTracking.trackEmailEvent,
  internal.emailTracking.completeEmailCampaign,
];
const actions = [
  internal.webhookHandlers.handleResendWebhook,
  internal.webhookHandlers.handlePostmarkWebhook,
  internal.webhookHandlers.handleAhaSendWebhook,
  internal.webhookHandlers.handleSESWebhook,
];

http.route({
  path: "/tracking",
  method: "POST",
  handler: httpAction(async (ctx, request): Promise<Response> => {
    const key = process.env.CONVEX_TRACKING_SECRET;
    if (!key || key.length < 32 || request.headers.get("Authorization") !== "Bearer " + key) {
      return new Response(null, { status: 401 });
    }
    const { name, args } = await request.json();
    const query = queries.find((fn) => getFunctionName(fn) === name);
    const mutation = mutations.find((fn) => getFunctionName(fn) === name);
    const action = actions.find((fn) => getFunctionName(fn) === name);
    if (query) return Response.json(await ctx.runQuery(query, args));
    if (mutation) return Response.json((await ctx.runMutation(mutation, args)) ?? null);
    if (action) return Response.json((await ctx.runAction(action, args)) ?? null);
    return new Response(null, { status: 404 });
  }),
});

// Separate credential for the SQL archive worker. The application tracking key
// must never grant access to cross-tenant exports or retention operations.
http.route({
  path: "/tracking-archive",
  method: "POST",
  handler: httpAction(async (ctx, request): Promise<Response> => {
    const key = process.env.CONVEX_ARCHIVE_SECRET;
    if (
      !key ||
      key.length < 32 ||
      key === process.env.CONVEX_TRACKING_SECRET ||
      request.headers.get("Authorization") !== "Bearer " + key
    )
      return new Response(null, { status: 401 });
    const { name, args } = await request.json();
    const archive = internal.archive;
    if (name === getFunctionName(archive.readBatch))
      return Response.json(await ctx.runQuery(archive.readBatch, {}));
    if (name === getFunctionName(archive.acknowledge)) {
      await ctx.runMutation(archive.acknowledge, args);
      return Response.json(null);
    }
    if (name === getFunctionName(archive.prune)) return Response.json(await ctx.runMutation(archive.prune, {}));
    return new Response(null, { status: 404 });
  }),
});

export default http;
