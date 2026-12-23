import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken, requireTenant, requirePermission, requestPermissions, type AuthRequest } from '../middleware/auth-middleware';
import { getConvexClient, internal } from '../utils/convexClient';
import type { Id } from '../../convex/_generated/dataModel';

const limit = z.number().int().positive().max(500).optional();
const campaignId = z.string().uuid();
const filter = z.string().max(64).optional();
const trackingRequest = z.discriminatedUnion('operation', [
  z.object({ operation: z.literal('getTenantCampaignStats'), sendType: z.literal('newsletter'), campaignIds: z.array(campaignId).min(1).max(100) }).strict(),
  z.object({ operation: z.literal('getTenantEventPage'), sendType: z.enum(['newsletter', 'individual']).optional(), cursor: z.string().max(4096).optional() }).strict(),
  z.object({ operation: z.literal('getTenantRecentEvents'), sendType: z.enum(['newsletter', 'individual']).optional(), limit }).strict(),
  z.object({ operation: z.literal('getCampaignStats'), campaignId }).strict(),
  z.object({ operation: z.literal('getCampaignSends'), campaignId, limit, status: filter }).strict(),
  z.object({ operation: z.literal('getCampaignEvents'), campaignId, limit, eventType: filter }).strict(),
  z.object({ operation: z.literal('getStatusBreakdown'), campaignId }).strict(),
  z.object({ operation: z.literal('getEmailTrajectory'), trackedSendId: z.string().min(1).max(128), cursor: z.string().max(4096).optional() }).strict(),
]);

export const trackingRoutes = Router();
trackingRoutes.post('/newsletters/tracking', authenticateToken, requireTenant, requirePermission('newsletters.view'),
  async (req: AuthRequest, res) => {
    const parsed = trackingRequest.safeParse(req.body);
    if (!parsed.success) return res.sendStatus(400);
    const tenantId = req.user!.tenantId;
    try {
      const policy = await requestPermissions(req);
      if ((parsed.data.operation === 'getTenantRecentEvents' || parsed.data.operation === 'getTenantEventPage') && parsed.data.sendType !== 'newsletter' &&
          !(policy['emails.view'] && policy['emails.view_status'])) {
        if (parsed.data.sendType === 'individual') return res.sendStatus(403);
        parsed.data.sendType = 'newsletter';
      }
      const client = getConvexClient();
      if (!client) return res.sendStatus(503);
      res.set('Cache-Control', 'private, no-store');
      const tracking = internal.emailTracking;
      if (parsed.data.operation === 'getTenantEventPage') {
        const { sendType, cursor } = parsed.data;
        return res.json(await client.query(tracking.getTenantEventPage, { tenantId, sendType, cursor }));
      }
      if (parsed.data.operation === 'getTenantRecentEvents') {
        const { sendType, limit } = parsed.data;
        return res.json(await client.query(tracking.getTenantRecentEvents, { tenantId, sendType, limit }));
      }
      if (parsed.data.operation === 'getEmailTrajectory') {
        return res.json(await client.query(tracking.getEmailTrajectory, {
          tenantId, cursor: parsed.data.cursor, trackedSendId: parsed.data.trackedSendId as Id<'trackedEmailSends'>,
        }));
      }
      const { operation, ...args } = parsed.data;
      return res.json(await client.query(tracking[operation], { ...args, tenantId }));
    } catch {
      return res.sendStatus(503);
    }
  });

trackingRoutes.post('/email-contacts/engagement', authenticateToken, requireTenant, requirePermission('contacts.view'),
  async (req: AuthRequest, res) => {
    const parsed = z.object({ recipientEmail: z.string().email() }).strict().safeParse(req.body);
    if (!parsed.success) return res.sendStatus(400);
    const client = getConvexClient();
    if (!client) return res.sendStatus(503);
    try {
      res.set('Cache-Control', 'private, no-store');
      return res.json(await client.query(internal.emailTracking.getRecipientEngagement, {
        tenantId: req.user!.tenantId, recipientEmail: parsed.data.recipientEmail,
      }));
    } catch {
      return res.sendStatus(503);
    }
  });
