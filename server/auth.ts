import { accountAppName } from "../shared/taskyEmail";
import { betterAuth, APIError } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { db } from "./db";
import { maxSignupCompany, maxSignupPassword, minSignupPassword, signupPassword } from "@shared/registration";
import { betterAuthUser, betterAuthSession, betterAuthAccount, betterAuthVerification } from "@shared/schema";
import { triggerTransactionalEmail } from "./lib/trigger";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { issueEmailVerification } from './utils/emailVerification';
import { cookiesShouldBeSecure } from "./utils/cookieSecurity";

export function getAuthSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error("BETTER_AUTH_SECRET environment variable is not set. Refusing to start with an insecure fallback.");
  }
  return secret;
}

// Sessions are persisted in PostgreSQL. Restrict access to session and
// credential tables and keep the signing secret separate from the database.
const authInstance = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: betterAuthUser,
      session: betterAuthSession,
      account: betterAuthAccount,
      verification: betterAuthVerification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: minSignupPassword,
    maxPasswordLength: maxSignupPassword,
    // The application handles password resets and defers provisioning until checkout.
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user }) => {
      try {
        const { token, expiresAt } = issueEmailVerification(user.email, getAuthSecret());
        // Persist the token on the user row so the verify-email endpoint can
        // enforce single-use (cleared after consumption).
        await db.update(betterAuthUser)
          .set({
            emailVerificationToken: token,
            emailVerificationExpires: expiresAt,
            lastVerificationEmailSent: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(betterAuthUser.id, user.id));

        console.log("📧 [Auth] Dispatching verification email via Trigger.dev");
        const result = await triggerTransactionalEmail({
          type: "verification",
          recipientEmail: user.email,
          recipientName: (user as any).firstName || user.name?.split(' ')[0],
          verificationToken: token,
          baseUrl: process.env.BASE_URL || `http://localhost:${process.env.PORT || "5002"}`,
          appName: accountAppName(),
        });
        if (result.success) {
          console.log(`✅ [Auth] Verification email task dispatched, runId: ${result.runId}`);
        } else {
          console.error(`❌ [Auth] Failed to dispatch verification email task:`, result.error);
          // Don't block signup — user can resend via /resend-verification
        }
      } catch (error) {
        console.error("❌ [Auth] Failed to send verification email:", error);
        // Don't block signup — user can resend via /resend-verification
      }
    },
  },
  socialProviders: {
    // Configure social providers as needed
    // Example: google, github, etc.
  },
  baseURL: process.env.BASE_URL || `http://localhost:${process.env.PORT || "5002"}`,
  secret: getAuthSecret(),
  // Trusted origins.
  //
  // In production this is FAIL-CLOSED: only origins explicitly provided
  // via TRUSTED_ORIGINS (comma-separated) or the BASE_URL itself are
  // trusted. The hard-coded `https://weby.zendwise.work` etc. defaults
  // that lived here historically have been removed from the production
  // path so a misconfigured deploy can't silently trust the wrong host.
  //
  // The plain-HTTP development entries below are gated on NODE_ENV ===
  // 'development' (NOT just "!= production"), so if NODE_ENV is ever
  // unset in a deployment those origins do NOT become trusted.
  trustedOrigins: [
    process.env.BASE_URL,
    // Additional trusted origins from environment (comma-separated)
    ...(process.env.TRUSTED_ORIGINS?.split(",").map(o => o.trim()) || []),
    // Development-only convenience entries. NOTE: scoped to NODE_ENV
    // === 'development' explicitly — NOT "!= production" — so an
    // unset NODE_ENV doesn't accidentally trust plain-HTTP hosts.
    ...(process.env.NODE_ENV === "development" ? [
      `http://localhost:${process.env.PORT || "5002"}`,
      "http://localhost:5173",
      "http://127.0.0.1:35145",
      "http://weby.zendwise.work:3001",
      "http://websy.zendwise.work:3001",
      "http://webx.zendwise.work",
      process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : "",
    ] : []),
  ].filter(Boolean) as string[],
  // Add session callback to include custom user fields
  session: {
    updateAge: 24 * 60 * 60, // 24 hours
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    cookieCache: {
      enabled: false, // Disable cookie caching to ensure profile updates are reflected immediately
    },
  },
  // Cookie configuration for cross-origin/IP access
  advanced: {
    cookiePrefix: "better-auth",
    useSecureCookies: cookiesShouldBeSecure(),
    crossSubDomainCookies: {
      enabled: false, // Disable for IP access
    },
    defaultCookieAttributes: {
      sameSite: "lax",
      // Centralised in server/utils/cookieSecurity.ts so every Set-Cookie
      // site in the codebase agrees. See that file for the derivation
      // rules (COOKIES_SECURE env, BASE_URL scheme, NODE_ENV fallback).
      secure: cookiesShouldBeSecure(),
      httpOnly: true,
      path: "/",
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "Owner", // New users are owners of their own tenant
        required: false,
        input: false, // SECURITY: Prevent client-side modification via /api/auth/update-user
      },
      tenantId: {
        type: "string",
        defaultValue: "00000000-0000-0000-0000-000000000000", // Temporary placeholder, MUST be updated by signup hook
        required: false,
        input: false, // SECURITY: Prevent client-side modification via /api/auth/update-user
      },
      firstName: {
        type: "string",
        required: false,
      },
      lastName: {
        type: "string",
        required: false,
      },
      theme: {
        type: "string",
        defaultValue: "light",
        required: false,
      },
      menuExpanded: {
        type: "boolean",
        defaultValue: false,
        required: false,
      },
      avatarUrl: {
        type: "string",
        required: false,
      },
      timezone: {
        type: "string",
        defaultValue: "America/Chicago",
        required: false,
      },
      isActive: {
        type: "boolean",
        defaultValue: true,
        required: false,
        input: false, // SECURITY: Prevent client-side modification via /api/auth/update-user
      },
      twoFactorEnabled: {
        type: "boolean",
        defaultValue: false,
        required: false,
        input: false,
      },
      language: {
        type: "string",
        defaultValue: "en",
        required: false,
      },
      pendingCompanyName: {
        type: "string",
        required: false,
        // Writable from the signup client so the company name entered on the
        // signup form is persisted atomically on the user row and read later
        // by tenant provisioning (see provisionTenantForUser).
      },
    },
  },
  // Hooks — pre-signup: enforce password complexity; post-signup: parse name.
  // Tenant + company creation is DEFERRED until Stripe payment is confirmed
  // (handled by confirm-checkout and the checkout.session.completed webhook).
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const path = ctx.path || "";
      // Impersonation has an absolute one-hour expiry. A short expiry looks
      // immediately due for renewal under the normal seven-day rolling policy.
      if (path === "/get-session" && !ctx.query?.disableRefresh) {
        const token = await ctx.getSignedCookie(ctx.context.authCookies.sessionToken.name, ctx.context.secret);
        if (token && token.startsWith("impersonation_")) {
          return { context: { query: { ...ctx.query, disableRefresh: true } } };
        }
      }
      // Enforce password complexity on sign-up (Better Auth only checks length)
      if (path.includes("sign-up") && ctx.body?.password) {
        const password = signupPassword.safeParse(ctx.body.password);
        if (!password.success) {
          const issue = password.error.issues[0];
          throw new APIError("BAD_REQUEST", {
            code: issue.code === "too_small" ? "PASSWORD_TOO_SHORT"
              : issue.code === "too_big" ? "PASSWORD_TOO_LONG" : "PASSWORD_REQUIREMENTS",
            message: issue.message,
          });
        }
      }

      // Sanitize the pendingCompanyName signup field — mirrors the guards in
      // /api/signup/store-company-name (trim + 200 char cap) since the field
      // now flows directly through Better Auth's additionalFields and bypasses
      // that endpoint's validation.
      if (path.includes("sign-up") && ctx.body?.pendingCompanyName != null) {
        const raw = ctx.body.pendingCompanyName;
        if (typeof raw !== "string") {
          delete ctx.body.pendingCompanyName;
        } else {
          const trimmed = raw.trim();
          if (!trimmed) {
            delete ctx.body.pendingCompanyName;
          } else if (trimmed.length > maxSignupCompany) {
            throw new APIError("BAD_REQUEST", { code: "COMPANY_NAME_TOO_LONG", message: "Company name too long" });
          } else {
            ctx.body.pendingCompanyName = trimmed;
          }
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      try {
        const path = ctx.path || "";

        // Post sign-up: parse name into firstName/lastName
        if (!path.includes("sign-up")) return;

        // Better Auth also runs after-hooks on rejected registrations. Only
        // the user returned by a successful signup may receive these updates.
        const created = (ctx.context.returned as { user?: { id: string } } | undefined)?.user;
        if (!created?.id) return;

        const userRecord = await db.query.betterAuthUser.findFirst({
          where: eq(betterAuthUser.id, created.id)
        });

        if (!userRecord) return;

        // Parse firstName / lastName from full name if not already set
        if (!userRecord.firstName && userRecord.name) {
          const parts = userRecord.name.trim().split(/\s+/);
          const firstName = parts[0] || '';
          const lastName = parts.slice(1).join(' ') || '';
          await db.update(betterAuthUser)
            .set({ firstName, lastName, updatedAt: new Date() })
            .where(eq(betterAuthUser.id, userRecord.id));
        }

        // Persist the pending company name captured via /api/signup/store-company-name
        // onto the user row so tenant/company provisioning (which may run minutes later
        // after Stripe checkout) can read it reliably — the in-memory Map has a short
        // TTL and a tight capacity, so we must copy it to durable storage immediately.
        if (!userRecord.pendingCompanyName) {
          const hmacKey = process.env.BETTER_AUTH_SECRET || '';
          const pendingStoreKey = crypto
            .createHmac('sha256', hmacKey)
            .update(userRecord.email.toLowerCase())
            .digest('hex');
          const pendingEntry = (global as any).pendingCompanyNames?.get?.(pendingStoreKey);
          const pendingName =
            pendingEntry && pendingEntry.expiresAt > Date.now() ? pendingEntry.name : null;
          if (pendingName) {
            await db.update(betterAuthUser)
              .set({ pendingCompanyName: pendingName, updatedAt: new Date() })
              .where(eq(betterAuthUser.id, userRecord.id));
            (global as any).pendingCompanyNames?.delete?.(pendingStoreKey);
          }
        }

        console.log("[Signup Hook] Account created, awaiting verification and checkout");
      } catch (error) {
        console.error('❌ [Signup Hook] Error in post-signup hook:', error);
        // Don't throw — auth should still succeed
      }
    }),
  },
});

// For Express integration, we need to extract the handler
export const auth = authInstance;
