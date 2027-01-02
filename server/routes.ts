import type { Express } from "express";
import { createServer, type Server } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";
import cookieParser from "cookie-parser";
import { setSessionCookie } from "./utils/sessionCookie";

// Import route modules
import { adminRoutes } from "./routes/adminRoutes";
import { formFrame, formsRoutes } from "./routes/formsRoutes";
import { formTagsRoutes } from "./routes/formTagsRoutes";
import { subscriptionRoutes } from "./routes/subscriptionRoutes";
import { companyRoutes } from "./routes/companyRoutes";
import { shopsRoutes } from "./routes/shopsRoutes";
import { emailManagementRoutes } from "./routes/email";
import { trackingRoutes } from "./routes/trackingRoutes";
import { newsletterRoutes } from "./routes/newsletterRoutes";
import { cardImageRoutes } from "./routes/cardImageRoutes";
import { newsletterImageRoutes } from "./routes/newsletterImageRoutes";
import { authenticateToken, requireTenant, requirePermission, getEffectivePermissions } from "./middleware/auth-middleware";
import { filterByShop } from "./middleware/shop-filter";

import { webhookRoutes } from "./routes/webhookRoutes";
import { devRoutes } from "./routes/devRoutes";
import { preferencesError } from "./routes/email/preferencesPage";
import { emailRoutes } from "./routes/emailRoutes";
import { userRoutes } from "./routes/userRoutes";
import { authRoutes } from "./routes/authRoutes";
import { twoFactorRoutes } from "./routes/twoFactorRoutes";
import { loginRoutes } from "./routes/loginRoutes";
import { getAuthSecret } from "./auth";
import { tenantLimitsRoutes } from "./routes/tenantLimitsRoutes";
import { promotionRoutes } from "./routes/promotionRoutes";
import customCardsRoutes from "./routes/customCardsRoutes";
import appointmentRoutes from "./routes/appointmentRoutes";
import appointmentRemindersRoutes from "./routes/appointmentRemindersRoutes";
import appointmentNotesRoutes from "./routes/appointmentNotesRoutes";
import appointmentConfirmationRoutes from "./routes/appointmentConfirmationRoutes";
import availabilityRoutes from "./routes/availabilityRoutes";
import suppressionManagementRoutes from "./routes/suppressionManagementRoutes";
import aiRoutes from "./routes/aiRoutes";
import newsletterAIRoutes from "./routes/newsletterAIRoutes";
import { templateRoutes } from "./routes/templateRoutes";
import { signupRoutes } from "./routes/signupRoutes";
import { segmentListRoutes } from "./routes/segmentListRoutes";
import { activityRoutes } from "./routes/activityRoutes";
import { accountUsageRoutes } from "./routes/accountUsageRoutes";
import { accountRoutes } from "./routes/accountRoutes";
import { roleRoutes } from "./routes/roleRoutes";
import internalRoutes from "./routes/internalRoutes";
import { statsRoutes } from "./routes/statsRoutes";
import { newsletterReactionRoutes } from "./routes/newsletterReactionRoutes";
import { publicBlogRoutes, publicNewsletterRoutes } from "./routes/publicNewsletterRoutes";
import { loyaltyPage, loyaltyRoutes, publicLoyaltyRoutes } from "./routes/loyaltyRoutes";
import { publicBookingRoutes } from "./routes/publicBookingRoutes";
import { publicPromotionRoutes } from "./routes/publicPromotionRoutes";
import { analyticsRoutes } from "./routes/analyticsRoutes";
import { translationRoutes } from "./routes/translationRoutes";
import { db } from "./db";
import { storage } from "./storage";
import { betterAuthSession } from "@shared/schema";
import { eq, like, and, gt, sql } from "drizzle-orm";
import { invalidateTenantPlanCache } from "./utils/userSecurityCache";

// Import middleware
import { authRateLimiter, apiRateLimiter, jwtTokenRateLimiter, activityLogRateLimiter } from "./middleware/security";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export async function registerRoutes(app: Express): Promise<Server> {
  // Cookie parser middleware
  app.use(cookieParser());

  // Called by the admin server after plan changes: drops the cached plan and
  // locks/restores users and shops to match the new one.
  // Secured by BETTER_AUTH_SECRET (shared between both servers).
  app.post("/api/admin-cache/invalidate-tenant-plan", async (req, res) => {
    const secret = req.headers['x-admin-secret'];
    if (!secret || secret !== getAuthSecret()) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const { tenantId } = req.body;
    if (tenantId) {
      invalidateTenantPlanCache(tenantId);
      try {
        await storage.syncPlanResources(tenantId);
      } catch (error) {
        console.error('Failed to sync plan resources after an admin plan change:', error);
        return res.status(500).json({ error: 'Failed to sync plan resources' });
      }
    }
    return res.json({ success: true });
  });

  // Rate limiting
  // Note: Auth rate limiting handled by better-auth
  app.use("/api", apiRateLimiter);

  // Shop filter middleware — reads x-shop-id header, validates shop ownership,
  // and attaches req.shopId for downstream route handlers to use for filtering.
  // Runs on all /api routes; skips gracefully if user is not authenticated.
  app.use("/api", filterByShop);

  // Admin impersonation callback — sets the session cookie from this origin and redirects.
  // Lives outside /api/auth/* to avoid the Better Auth catch-all handler.
  // Placed after apiRateLimiter so it is rate-limited.
  app.get("/api/impersonate-callback", async (req, res) => {
    try {
      const nonce = req.query.nonce as string;
      if (!nonce || !/^[a-f0-9]{64}$/.test(nonce)) {
        return res.status(400).send('Invalid token');
      }

      // Atomically find AND consume the nonce in one statement to prevent replay races.
      // The nonce is embedded in userAgent; stripping it marks the session as consumed.
      const noncePattern = `[nonce:${nonce}]`;
      const sixtySecondsAgo = new Date(Date.now() - 60_000);

      const [session] = await db
        .update(betterAuthSession)
        .set({
          token: sql`'impersonation_' || ${betterAuthSession.token}`,
          userAgent: sql`replace(${betterAuthSession.userAgent}, ${' ' + noncePattern}, '')`,
        })
        .where(and(
          like(betterAuthSession.userAgent, `Admin Impersonation%${noncePattern}`),
          gt(betterAuthSession.createdAt, sixtySecondsAgo),
        ))
        .returning();

      if (!session) return res.status(400).send('Invalid or expired impersonation link');

      // Use the shared signer so impersonation, primary login, and 2FA
      // verification all produce identically-formatted Better-Auth
      // session cookies. Impersonation sessions are scoped to 1 hour
      // (vs. the 7-day standard) via the maxAgeMs override.
      setSessionCookie(res, session.token, { maxAgeMs: 60 * 60 * 1000 });

      return res.redirect('/');
    } catch (err) {
      console.error('Impersonate callback error:', err);
      return res.status(500).send('Failed to complete impersonation');
    }
  });

  // API Routes
  // Note: Auth routes handled by better-auth middleware
  // Internal routes (authenticated via internal service middleware)
  app.use("/api/internal", internalRoutes);


  // Public routes (no authentication required)
  app.use("/api/public/blogs", publicBlogRoutes);
  app.use("/api/public/newsletters", publicNewsletterRoutes); // Public newsletter web viewing (blog format)
  app.get("/loyalty/requests", (_req, res, next) => {
    res.locals.loyaltyHead = '<link rel="manifest" href="/stamp-requests.webmanifest"><link rel="apple-touch-icon" href="/images/staff-180.png">';
    next();
  });
  app.get("/rewards/:id", loyaltyPage);
  app.use("/api/public/loyalty", publicLoyaltyRoutes);
  app.use("/api/public/booking", publicBookingRoutes); // Public availability/booking page
  app.use("/api/public/promotions", publicPromotionRoutes); // Public promotion terms page (blog format)
  app.use("/api/newsletter-reactions", newsletterReactionRoutes); // Public reaction endpoint + authenticated stats
  app.use("/api/appointments", appointmentConfirmationRoutes); // Public appointment confirmation/decline

  app.use("/api/signup", signupRoutes); // Signup helper endpoints
  app.use("/api/admin", adminRoutes);

  // Current user's effective permissions (defaults + tenant overrides)
  app.get("/api/me/permissions", authenticateToken, requireTenant, async (req: any, res) => {
    try {
      const permissions = await getEffectivePermissions(req.user.role, req.user.tenantId);
      res.set('Cache-Control', 'private, no-store').json({ permissions });
    } catch (error) {
      console.error('Get user permissions error:', error);
      res.status(500).json({ message: 'Failed to get permissions' });
    }
  });

  app.use("/api/user", authRoutes); // User-facing session endpoints
  app.get("/embed/forms/:id", formFrame);
  app.use("/api/forms", formsRoutes);
  app.use("/api/form-tags", formTagsRoutes);
  app.use("/api/subscription", subscriptionRoutes);
  app.use("/api/company", companyRoutes);
  app.use("/api/shops", shopsRoutes);
  app.use("/api", emailManagementRoutes);
  app.use("/api", trackingRoutes);
  app.use("/api/newsletters", translationRoutes);  // Must be before newsletterRoutes so /translation-languages isn't caught by /:id
  app.use("/api/newsletters/ai", newsletterAIRoutes);  // Must be before newsletterRoutes so /ai/* isn't caught by /:id
  app.use("/api/newsletters", newsletterRoutes);
  app.use("/api/card-images", cardImageRoutes);
  app.use("/api/newsletter-images", newsletterImageRoutes);
  app.use("/api/promotions", promotionRoutes);
  app.use("/api/loyalty", loyaltyRoutes);
  app.use("/api/custom-cards", customCardsRoutes);
  app.use("/api/appointments", appointmentRoutes);
  app.use("/api/appointment-reminders", appointmentRemindersRoutes);
  app.use("/api/appointment-notes", appointmentNotesRoutes);
  app.use("/api/availability", availabilityRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api/suppression", suppressionManagementRoutes);
  // Handle Stripe checkout success redirect
  app.get("/", (req, res, next) => {
    const { checkout_success, session_id } = req.query;

    if (checkout_success === 'true' && session_id) {
      // Redirect to frontend dashboard with success parameters
      res.redirect(`/dashboard?checkout_success=true&session_id=${session_id}`);
    } else {
      // Let Vite (dev) or serveStatic (prod) handle serving the frontend
      next();
    }
  });

  app.use("/api/templates", templateRoutes);
  app.use("/api", segmentListRoutes);
  app.use("/api/activity-logs", activityLogRateLimiter, activityRoutes);
  app.use("/api/account-usage", accountUsageRoutes);
  app.use("/api/account", accountRoutes); // Self-service account deletion & data export
  app.use("/api/stats", statsRoutes);
  app.use("/api/analytics", analyticsRoutes);

  // Newsletter stats endpoint
  app.get("/api/newsletter-stats", authenticateToken, requireTenant, requirePermission('newsletters.view'), async (req: any, res) => {
    try {
      const { db } = await import('./db');
      const { newsletters } = await import('@shared/schema');
      const { sql } = await import('drizzle-orm');

      const stats = await db.select({
        totalNewsletters: sql<number>`count(*)`,
        draftNewsletters: sql<number>`count(*) filter (where status = 'draft')`,
        scheduledNewsletters: sql<number>`count(*) filter (where status = 'scheduled')`,
        sentNewsletters: sql<number>`count(*) filter (where status = 'sent')`,
        newslettersThisMonth: sql<number>`count(*) filter (where created_at >= current_date - interval '30 days')`,
      }).from(newsletters).where(sql`${newsletters.tenantId} = ${req.user.tenantId}`);

      res.json(stats[0]);
    } catch (error) {
      console.error('Get newsletter stats error:', error);
      res.status(500).json({ message: 'Failed to get newsletter statistics' });
    }
  });

  // Promotion stats endpoint
  app.get("/api/promotion-stats", authenticateToken, requireTenant, requirePermission('promotions.view'), async (req: any, res) => {
    try {
      const { storage } = await import('./storage');
      const stats = await storage.getPromotionStats(req.user.tenantId);
      res.json(stats);
    } catch (error) {
      console.error('Get promotion stats error:', error);
      res.status(500).json({ message: 'Failed to get promotion statistics' });
    }
  });


  app.use("/api/webhooks", webhookRoutes);
  if (process.env.NODE_ENV !== 'production') {
    app.use("/api/dev", devRoutes);
  }
  app.use("/api/email", emailRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/roles", roleRoutes);
  app.use("/api/2fa", twoFactorRoutes);
  app.use("/api/auth", authRateLimiter, loginRoutes, (_req, res) => {
    res.status(404).json({ message: "Not found" });
  });
  app.use("/api/tenant-limits", tenantLimitsRoutes);

  // Birthday test endpoint - sends a test birthday card via Trigger.dev + Resend
  // Business logic extracted to server/services/birthdayTestService.ts for testability
  app.post("/api/birthday-test", authenticateToken, requireTenant, requirePermission('birthdays.manage'), requirePermission('emails.send'), async (req: any, res) => {
    try {
      const { sendBirthdayTestEmail } = await import('./services/birthdayTestService');

      const result = await sendBirthdayTestEmail(
        req.user.tenantId,
        req.user.id,
        req.body
      );

      if (!result.success) {
        const statusCode = result.errorCode === 'opted_out' ? 403 : 400;
        return res.status(statusCode).json(result);
      }

      res.json(result);
    } catch (error) {
      console.error('❌ [Birthday Test] Failed to send test birthday card:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  app.get("/api/birthday-test/:runId", authenticateToken, requireTenant, requirePermission('birthdays.manage'), async (req: any, res) => {
    try {
      const { getBirthdayTestStatus } = await import('./services/birthdayTestStatus');
      const status = await getBirthdayTestStatus(req.params.runId, req.user.tenantId, req.user.id);
      if (!status) return res.sendStatus(404);
      res.set("Cache-Control", "no-store").json({ status });
    } catch {
      res.status(503).json({ error: "Could not check birthday test status" });
    }
  });

  // Birthday unsubscribe/resubscribe - redirect to native unsubscribe preferences page
  // These were previously proxied to cardprocessor-go; now handled natively via /api/email/unsubscribe
  app.get("/api/unsubscribe/birthday", (req: any, res) => {
    const token = req.query.token as string;
    if (!token) {
      return res.status(400).type('text/html').send(preferencesError('Missing or invalid unsubscribe link.'));
    }
    res.redirect(`/api/email/unsubscribe?token=${encodeURIComponent(token)}&type=birthdays`);
  });

  app.get("/api/resubscribe/birthday", (req: any, res) => {
    const token = req.query.token as string;
    if (!token) {
      return res.status(400).type('text/html').send(preferencesError('Missing or invalid unsubscribe link.'));
    }
    res.redirect(`/api/email/unsubscribe?token=${encodeURIComponent(token)}&type=birthdays`);
  });

  // Generate external service token endpoint
  app.post("/api/external-token", authenticateToken, requireTenant, jwtTokenRateLimiter, async (req: any, res) => {
    try {
      // Use consistent auth secret (same as loginRoutes.ts)
      const jwtSecret = getAuthSecret();

      const jwt = await import('jsonwebtoken');

      // Generate token with minimal claims and shorter expiration
      const token = jwt.default.sign(
        {
          sub: req.user.id,           // Standard 'subject' claim
          tenant: req.user.tenantId,  // Only essential data
          scope: 'external-service',  // Specific scope
          iat: Math.floor(Date.now() / 1000)
        },
        jwtSecret,
        {
          expiresIn: '15m',          // Reduced from 1 hour to 15 minutes
          algorithm: 'HS256',
          issuer: 'authentik-api',
          audience: 'external-services'
        }
      );

      // Audit log for security monitoring
      console.log('🔒 [Security] External JWT token generated:', {
        userId: req.user.id,
        userAgent: req.get('User-Agent'),
        ip: req.ip || req.connection.remoteAddress,
        timestamp: new Date().toISOString()
      });

      res.json({
        token,
        expiresIn: 900, // 15 minutes in seconds
        tokenType: 'Bearer'
      });
    } catch (error) {
      console.error('External token generation error:', error);
      res.status(500).json({ message: 'Failed to generate external service token' });
    }
  });

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || "1.0.0",
    });
  });

  // API documentation endpoint
  app.get("/api/docs", (req, res) => {
    res.json({
      message: "Authentik API Documentation",
      version: "1.0.0",
      endpoints: {
        user: "/api/user/* (sessions, logout-all)",
        admin: "/api/admin/*",
        forms: "/api/forms/*",
        subscription: "/api/subscription/*",
        company: "/api/company/*",
        shops: "/api/shops/*",
        emailManagement: "/api/email-contacts/*, /api/email-lists/*, /api/bounced-emails/*, /api/contact-tags/*",
        newsletters: "/api/newsletters/*",

        webhooks: "/api/webhooks/*",
        dev: "/api/dev/*",
        email: "/api/email/*",
        users: "/api/users/*",
        twoFactor: "/api/2fa/*",
        templates: "/api/templates/* (CRUD operations with tenant filtering)",
      },
      documentation: "https://docs.zendwise.work/api",
    });
  });

  // Create HTTP server
  const server = createServer(app);

  return server;
}
