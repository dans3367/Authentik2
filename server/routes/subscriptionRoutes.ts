import { checkoutOrigin, checkoutParams, hasAccess, matchesPlan, stripeId, subscriptionState, trialEligible } from '../services/stripeCheckout';
import { Router, type Response } from 'express';
import crypto from 'crypto';
import { db } from '../db';
import { sql, eq, or, and } from 'drizzle-orm';
import { betterAuthUser, subscriptionPlans, companies, subscriptions, tenants, shops } from '@shared/schema';
import { authenticateToken, requireTenant, requirePermission, requireVerifiedEmail } from '../middleware/auth-middleware';
import { storage } from '../storage';
import Stripe from 'stripe';
import { invalidateUserSecurity, invalidateTenantPlanCache } from '../utils/userSecurityCache';

export const subscriptionRoutes = Router();

const PLACEHOLDER_TENANT_ID = '00000000-0000-0000-0000-000000000000';
const OLD_DEFAULT_TENANT_ID = '2f6f5ec2-a56f-47d0-887d-c6b9c1bb56ff';

function isPlaceholderTenant(tenantId: string | null | undefined): boolean {
  return !tenantId || tenantId === PLACEHOLDER_TENANT_ID || tenantId === OLD_DEFAULT_TENANT_ID;
}

/**
 * Mask an email for logging: "d***@example.com"
 */
function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local[0]}***@${domain}`;
}

/**
 * Truncate a UUID for logging: "a1b2c3d4..."
 */
function truncateId(id: string): string {
  return id.length > 8 ? `${id.slice(0, 8)}...` : id;
}

// Called inside the fulfillment transaction while the user row is locked.
async function provisionTenantForUser(tx: Transaction, userId: string): Promise<string> {
  // Re-check after acquiring lock — the other caller may have already provisioned
  const userRecord = await tx.query.betterAuthUser.findFirst({
    where: eq(betterAuthUser.id, userId),
  });

  if (!userRecord) throw new Error(`User not found: ${userId}`);

  if (userRecord.tenantId && !isPlaceholderTenant(userRecord.tenantId)) {
    console.log(`✅ [Provision] User ${maskEmail(userRecord.email)} already has tenant (after lock): ${truncateId(userRecord.tenantId)}`);
    return userRecord.tenantId;
  }

  console.log(`🔧 [Provision] Creating tenant+company for user: ${maskEmail(userRecord.email)}`);

  // Resolve the company name entered at signup. Prefer the durable column on
  // the user row (populated by the Better Auth post-signup hook), then fall
  // back to the in-memory map (legacy signups that predate the column), then
  // to 'My Organization'. We deliberately no longer generate
  // `${userRecord.name}'s Organization` — that produced noise like "Bob Owens's
  // Organization" which propagated into tenants, companies, shops and the
  // email/blog design company-name fields.
  const hmacKey = process.env.BETTER_AUTH_SECRET || '';
  const pendingStoreKey = crypto.createHmac('sha256', hmacKey).update(userRecord.email.toLowerCase()).digest('hex');
  const pendingEntry = (global as any).pendingCompanyNames?.get?.(pendingStoreKey);
  const pendingCompanyNameFromMap = pendingEntry && pendingEntry.expiresAt > Date.now() ? pendingEntry.name : undefined;
  const companyName =
    (userRecord.pendingCompanyName && userRecord.pendingCompanyName.trim()) ||
    pendingCompanyNameFromMap ||
    'My Organization';

  // Generate a unique slug
  let baseSlug = userRecord.email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '-');
  let slug = baseSlug;
  let attempts = 0;

  while (attempts < 10) {
    const existingTenant = await tx.query.tenants.findFirst({
      where: eq(tenants.slug, slug),
    });
    if (!existingTenant) break;
    attempts++;
    slug = `${baseSlug}-${attempts}`;
  }

  // Create tenant
  const [newTenant] = await tx.insert(tenants).values({
    name: companyName,
    slug,
    isActive: true,
    maxUsers: 10,
  }).returning();

  if (!newTenant?.id) {
    throw new Error('Failed to create tenant');
  }

  // Update user with new tenant ID and clear the pending company name now
  // that it has been persisted onto the tenant/company/shop records.
  await tx.update(betterAuthUser)
    .set({
      tenantId: newTenant.id,
      role: 'Owner',
      pendingCompanyName: null,
      updatedAt: new Date(),
    })
    .where(eq(betterAuthUser.id, userRecord.id));

  // Create company record
  const [newCompany] = await tx.insert(companies).values({
    tenantId: newTenant.id,
    ownerId: userRecord.id,
    name: companyName,
    setupCompleted: false,
    isActive: true,
  }).returning();

  if (!newCompany) {
    throw new Error('Failed to create company');
  }

  // Create default shop for the tenant
  const [defaultShop] = await tx.insert(shops).values({
    tenantId: newTenant.id,
    name: companyName,
    email: userRecord.email,
    phone: '',
    country: 'United States',
    status: 'active',
    isActive: true,
    isDefault: true,
  }).returning();

  if (defaultShop) {
    console.log(`🏪 [Provision] Default shop ${truncateId(defaultShop.id)} created for tenant ${truncateId(newTenant.id)}`);
  }

  // Clean up pending company name
  (global as any).pendingCompanyNames?.delete?.(pendingStoreKey);

  console.log(`✅ [Provision] Tenant ${truncateId(newTenant.id)} + company ${truncateId(newCompany.id)} + default shop created for ${maskEmail(userRecord.email)}`);
  return newTenant.id;
}

// A test key must match the sandbox explicitly selected for this deployment.
const secret = process.env.STRIPE_SECRET_KEY;
const stripe = secret ? new Stripe(secret) : null;
let sandboxVerified = false;
subscriptionRoutes.use(async (req, res, next) => {
  if (!stripe || !secret?.startsWith('sk_test_') || sandboxVerified ||
      (req.method !== 'POST' && req.path !== '/check-subscription')) return next();
  try {
    const expected = process.env.STRIPE_SANDBOX_ACCOUNT_ID;
    if (!expected || (await stripe.accounts.retrieve()).id !== expected) {
      return res.status(503).json({ message: 'Stripe sandbox account mismatch' });
    }
    sandboxVerified = true;
    next();
  } catch {
    res.status(503).json({ message: 'Unable to verify the Stripe sandbox' });
  }
});

// Get subscription plans
subscriptionRoutes.get("/plans", async (req, res) => {
  try {
    const plans = await db.query.subscriptionPlans.findMany({
      where: eq(subscriptionPlans.isActive, true),
      orderBy: sql`${subscriptionPlans.price} ASC`,
    });

    res.json(plans);
  } catch (error) {
    console.error('Get subscription plans error:', error);
    res.status(500).json({ message: 'Failed to get subscription plans' });
  }
});

// Get current tenant's effective plan (accessible to all authenticated users)
subscriptionRoutes.get("/tenant-plan", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;
    const plan = await storage.getTenantPlan(tenantId);

    // Also fetch current usage for context
    const [emailLimits, shopLimits, userLimits] = await Promise.all([
      storage.checkEmailLimits(tenantId),
      storage.checkShopLimits(tenantId),
      storage.checkUserLimits(tenantId),
    ]);

    res.json({
      plan: {
        name: plan.planName,
        maxUsers: plan.maxUsers,
        maxShops: plan.maxShops,
        monthlyEmailLimit: plan.monthlyEmailLimit,
        allowUsersManagement: plan.allowUsersManagement,
        allowRolesManagement: plan.allowRolesManagement,
        subscriptionStatus: plan.subscriptionStatus,
      },
      usage: {
        emails: {
          current: emailLimits.currentUsage,
          limit: emailLimits.monthlyLimit,
          remaining: emailLimits.remaining,
          canSend: emailLimits.canSend,
        },
        shops: {
          current: shopLimits.currentShops,
          limit: shopLimits.maxShops,
          canAdd: shopLimits.canAddShop,
        },
        users: {
          current: userLimits.currentUsers,
          limit: userLimits.maxUsers,
          canAdd: userLimits.canAddUser,
        },
      },
    });
  } catch (error) {
    console.error('Get tenant plan error:', error);
    res.status(500).json({ message: 'Failed to get tenant plan' });
  }
});

// Free trial signup - DEPRECATED
// This endpoint creates users without passwords which is a security risk.
// Users should sign up via Better Auth's standard signup flow instead.
// The signup hook in auth.ts will automatically create their tenant.
subscriptionRoutes.post("/free-trial-signup", async (req: any, res) => {
  // Return 410 Gone to indicate this endpoint is no longer available
  return res.status(410).json({
    message: 'This endpoint is deprecated. Please use the standard signup flow at /api/auth/sign-up/email',
    redirectTo: '/signup'
  });
});

// Get user's subscription
subscriptionRoutes.get("/my-subscription", authenticateToken, requireTenant, requirePermission('billing.view'), async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;

    // Get company info (companies table has tenantId field)
    const company = await db.query.companies.findFirst({
      where: eq(companies.tenantId, tenantId),
    });

    if (!company) {
      console.log('❌ [Subscription] No company found for tenantId:', tenantId);
      return res.status(404).json({ message: 'Company not found' });
    }

    // Get subscription separately by tenantId
    const subscription = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.tenantId, tenantId),
      with: {
        plan: true,
      },
    });

    const response = {
      company: {
        id: company.id,
        name: company.name,
      },
      subscription: subscription ? {
        id: subscription.id,
        status: subscription.status,
        planId: subscription.planId,
        plan: subscription.plan || null,
        isYearly: subscription.isYearly || false,
        // stripeCustomerId and stripeSubscriptionId intentionally omitted — sensitive
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        trialStart: subscription.trialStart,
        trialEnd: subscription.trialEnd,
        isOnTrial: subscription.status === 'trialing' && hasAccess(subscription),
        trialEligible: trialEligible(subscription),
        canManageRenewal: subscription.stripeSubscriptionId.startsWith('sub_') && hasAccess(subscription),
      } : null,
    };

    res.json(response);
  } catch (error) {
    console.error('Get subscription error:', error);
    res.status(500).json({ message: 'Failed to get subscription' });
  }
});

// Create Stripe checkout session
class CheckoutError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function checkoutFailure(res: Response, error: unknown) {
  if (error instanceof CheckoutError) return res.status(error.status).json({ message: error.message });
  console.error('Stripe checkout failed', error instanceof Error ? error.name : 'Unknown error');
  return res.status(502).json({ message: 'Could not reach billing. Please try again.' });
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Serialize both session creation and fulfillment for the same user or workspace.
async function lockBilling(tx: Transaction, userId: string) {
  const [user] = await tx.select({
    id: betterAuthUser.id, email: betterAuthUser.email, tenantId: betterAuthUser.tenantId,
    stripeCustomerId: betterAuthUser.stripeCustomerId, emailVerified: betterAuthUser.emailVerified,
  }).from(betterAuthUser).where(eq(betterAuthUser.id, userId)).for('update');
  if (!user?.emailVerified) throw new CheckoutError(403, 'Verified account required');
  if (!isPlaceholderTenant(user.tenantId)) {
    await tx.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, user.tenantId)).for('update');
  }
  return user;
}

async function startCheckout(req: any, res: Response) {
  if (!stripe) return res.status(503).json({ message: 'Billing is not configured' });
  const { planId, billingCycle = 'monthly' } = req.body;
  if (typeof planId !== 'string' || !['monthly', 'yearly'].includes(billingCycle)) {
    return res.status(400).json({ message: 'Invalid plan or billing cycle' });
  }
  try {
    const session = await db.transaction(async tx => {
      const user = await lockBilling(tx, req.user.id);
      const tenantId = user.tenantId;
      const signup = isPlaceholderTenant(tenantId);
      if (tenantId !== req.user.tenantId) throw new CheckoutError(409, 'Account changed. Refresh and try again.');
      const plan = await tx.query.subscriptionPlans.findFirst({
        where: and(eq(subscriptionPlans.id, planId), eq(subscriptionPlans.isActive, true)),
      });
      if (!plan?.isActive) throw new CheckoutError(404, 'Plan unavailable');
      const current = signup ? undefined : await tx.query.subscriptions.findFirst({
        where: eq(subscriptions.tenantId, tenantId), with: { plan: true },
      });
      if (Number(plan.price) > 0 && !(billingCycle === 'yearly' ? plan.stripeYearlyPriceId : plan.stripePriceId)) {
        throw new CheckoutError(503, 'Billing prices are not configured');
      }
      const upgrade = current && hasAccess(current) && !current.stripeSubscriptionId.startsWith('sub_') &&
        Number(plan.price) > 0 && (Number(current.plan.price) === 0 || req.path === '/upgrade-subscription');
      if (current && !upgrade && !['canceled', 'cancelled', 'incomplete_expired'].includes(current.status)) {
        throw new CheckoutError(409, 'Manage your existing subscription in Billing.');
      }

      // Never link an existing Stripe customer by email alone.
      let customer = current?.stripeCustomerId ?? user.stripeCustomerId;
      // A local workspace may predate a switch to a dedicated Stripe sandbox.
      // Never migrate a real billing relationship between accounts.
      if (secret?.startsWith('sk_test_') && customer?.startsWith('cus_')) {
        try {
          if ((await stripe.customers.retrieve(customer)).deleted) customer = null;
        } catch (error) {
          if (!(error instanceof Stripe.errors.StripeInvalidRequestError) || error.code !== 'resource_missing') throw error;
          customer = null;
        }
      }
      if (!customer?.startsWith('cus_')) {
        customer = (await stripe.customers.create({
          email: user.email, metadata: { app: 'zendwise', userId: user.id, ...(signup ? {} : { tenantId }) },
        }, { idempotencyKey: 'zendwise-customer-' + (signup ? user.id : tenantId) })).id;
        if (current) {
          await tx.update(subscriptions).set({ stripeCustomerId: customer }).where(eq(subscriptions.id, current.id));
        } else {
          await tx.update(betterAuthUser).set({ stripeCustomerId: customer }).where(eq(betterAuthUser.id, user.id));
        }
      }

      const params = checkoutParams(plan, billingCycle, customer, trialEligible(current), {
        userId: user.id, setupType: signup ? 'new_signup' : upgrade ? 'upgrade' : 'existing_user',
        ...(signup ? {} : { tenantId }),
        ...(current ? { previousId: current.stripeSubscriptionId } : {}),
      });
      const open = await stripe.checkout.sessions.list({ customer, status: 'open' });
      for (const attempt of open.data) {
        if (attempt.metadata?.app !== 'zendwise') continue;
        if (attempt.metadata.userId === user.id && attempt.metadata.planId === plan.id &&
            attempt.metadata.billingCycle === billingCycle && attempt.metadata.previousId === current?.stripeSubscriptionId) {
          return attempt;
        }
        await stripe.checkout.sessions.expire(attempt.id);
      }
      // The original checkout can finish before the redirect or webhook arrives.
      const recent = await stripe.subscriptions.list({ customer, status: 'all', limit: 100 });
      if (recent.data.some(sub => sub.metadata.app === 'zendwise' &&
        !['canceled', 'incomplete_expired'].includes(sub.status))) {
        throw new CheckoutError(409, 'Checkout already completed. Refresh to see your subscription.');
      }
      return stripe.checkout.sessions.create(params);
    });
    return res.json({ requiresPayment: true, checkoutUrl: session.url, url: session.url, sessionId: session.id });
  } catch (error) {
    return checkoutFailure(res, error);
  }
}

const manageBilling = requirePermission('billing.manage_subscription');
subscriptionRoutes.post('/setup-checkout', authenticateToken, requireVerifiedEmail,
  (req: any, res, next) => isPlaceholderTenant(req.user.tenantId) ? next() : manageBilling(req, res, next),
  startCheckout);
subscriptionRoutes.post('/create-checkout-session', authenticateToken, requireVerifiedEmail, requireTenant, manageBilling, startCheckout);

subscriptionRoutes.post('/create-portal-session', authenticateToken, requireTenant, manageBilling, async (req: any, res) => {
  try {
    if (!stripe) return res.status(503).json({ message: 'Billing is not configured' });
    const sub = await storage.getTenantSubscription(req.user.tenantId);
    if (!sub?.stripeCustomerId.startsWith('cus_')) return res.status(404).json({ message: 'No billing account' });
    const session = await stripe.billingPortal.sessions.create({
      customer: sub.stripeCustomerId, return_url: checkoutOrigin() + (hasAccess(sub) ? '/subscribe' : '/select-plan'),
    });
    res.json({ url: session.url });
  } catch (error) {
    checkoutFailure(res, error);
  }
});

subscriptionRoutes.post(['/cancel', '/reactivate'], authenticateToken, requireTenant, manageBilling, async (req: any, res) => {
  try {
    if (!stripe) return res.status(503).json({ message: 'Billing is not configured' });
    const tenantId = req.user.tenantId;
    const sub = await storage.getTenantSubscription(tenantId);
    if (!sub?.stripeSubscriptionId.startsWith('sub_')) return res.status(404).json({ message: 'No recurring subscription' });
    const updated = await stripe.subscriptions.update(sub.stripeSubscriptionId, {
      cancel_at_period_end: req.path === '/cancel',
    });
    await db.update(subscriptions).set({ ...subscriptionState(updated), updatedAt: new Date() })
      .where(and(eq(subscriptions.tenantId, tenantId), eq(subscriptions.stripeSubscriptionId, updated.id)));
    invalidateTenantPlanCache(tenantId);
    res.json({ cancelAtPeriodEnd: updated.cancel_at_period_end });
  } catch (error) {
    checkoutFailure(res, error);
  }
});

// Pre-flight check for downgrade impact
subscriptionRoutes.post("/check-downgrade", authenticateToken, requireTenant, requirePermission('billing.manage_subscription'), async (req: any, res) => {
  try {
    if (!req.user || !req.user.tenantId) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const { planId } = req.body;
    if (!planId) {
      return res.status(400).json({ message: 'Plan ID is required' });
    }

    const tenantId = req.user.tenantId;

    // Get the target plan
    const targetPlan = await db.query.subscriptionPlans.findFirst({
      where: eq(subscriptionPlans.id, planId),
    });

    if (!targetPlan) {
      return res.status(404).json({ message: 'Plan not found' });
    }

    // Get current usage and subscription in parallel
    const [userLimits, shopLimits, emailLimits, currentSubscription] = await Promise.all([
      storage.checkUserLimits(tenantId),
      storage.checkShopLimits(tenantId),
      storage.checkEmailLimits(tenantId),
      storage.getTenantSubscription(tenantId),
    ]);
    const currentPlan = currentSubscription?.plan;

    // Calculate impacts (resources that will be suspended)
    const impacts: Array<{ resource: string; current: number; limit: number | null; willSuspend: number }> = [];

    if (targetPlan.maxShops !== null && shopLimits.currentShops > targetPlan.maxShops) {
      impacts.push({
        resource: 'shops',
        current: shopLimits.currentShops,
        limit: targetPlan.maxShops,
        willSuspend: shopLimits.currentShops - targetPlan.maxShops,
      });
    }

    if (targetPlan.maxUsers !== null && userLimits.currentUsers > targetPlan.maxUsers) {
      impacts.push({
        resource: 'users',
        current: userLimits.currentUsers,
        limit: targetPlan.maxUsers,
        willSuspend: userLimits.currentUsers - targetPlan.maxUsers,
      });
    }

    // Determine feature losses
    const featureLosses: string[] = [];
    if (currentPlan?.allowUsersManagement && !targetPlan.allowUsersManagement) {
      featureLosses.push('User management');
    }
    if (currentPlan?.allowRolesManagement && !targetPlan.allowRolesManagement) {
      featureLosses.push('Role & permission management');
    }

    // Email limit change
    const emailLimitChange = {
      current: emailLimits.monthlyLimit,
      new: targetPlan.monthlyEmailLimit,
    };

    // Billing info
    const billing = {
      currentPlan: currentPlan?.displayName || 'No Plan',
      targetPlan: targetPlan.displayName,
      currentPrice: currentPlan?.price || '0.00',
      newPrice: targetPlan.price,
      effectiveDate: new Date().toISOString(),
    };

    res.json({
      canDowngrade: true,
      impacts,
      featureLosses,
      emailLimitChange,
      billing,
    });
  } catch (error) {
    console.error('Check downgrade error:', error);
    res.status(500).json({ message: 'Failed to check downgrade eligibility' });
  }
});

// Upgrade or downgrade subscription plan (Owner only)
subscriptionRoutes.post("/upgrade-subscription", authenticateToken, requireVerifiedEmail, requireTenant, requirePermission('billing.manage_subscription'), async (req: any, res) => {
  try {
    if (!req.user || !req.user.tenantId) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const { planId, billingCycle = 'monthly' } = req.body;
    if (!planId) {
      return res.status(400).json({ message: 'Plan ID is required' });
    }

    // Validate billingCycle parameter
    if (billingCycle !== 'monthly' && billingCycle !== 'yearly') {
      return res.status(400).json({ message: 'Invalid billing cycle. Must be "monthly" or "yearly"' });
    }

    const tenantId = req.user.tenantId;

    // Get company details
    const company = await db.query.companies.findFirst({
      where: eq(companies.tenantId, tenantId),
    });

    // Get the target plan
    const targetPlan = await db.query.subscriptionPlans.findFirst({
      where: eq(subscriptionPlans.id, planId),
    });

    if (!targetPlan?.isActive) return res.status(404).json({ message: 'Plan unavailable' });
    const existingSubscription = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.tenantId, tenantId), with: { plan: true },
    });
    const currentPlan = existingSubscription?.plan;
    const isYearly = billingCycle === 'yearly';
    const isDowngradeToFree = Number(targetPlan.price) === 0;
    const isDowngrade = Number(targetPlan.price) < Number(currentPlan?.price || 0);
    if (!existingSubscription || !hasAccess(existingSubscription) ||
        (!isDowngradeToFree && !existingSubscription.stripeSubscriptionId.startsWith('sub_'))) {
      return startCheckout(req, res);
    }
    if (currentPlan?.id === targetPlan.id && (isDowngradeToFree || existingSubscription.isYearly === isYearly)) {
      return res.status(409).json({ message: 'Already subscribed to this plan' });
    }

    // Keep one Stripe subscription and its original trial deadline across plan changes.
    let updated: Stripe.Subscription | undefined;
    if (existingSubscription.stripeSubscriptionId.startsWith('sub_')) {
      if (!stripe) return res.status(503).json({ message: 'Billing is not configured' });
      const sub = await stripe.subscriptions.retrieve(existingSubscription.stripeSubscriptionId);
      if (!hasAccess(subscriptionState(sub)) || stripeId(sub.customer) !== existingSubscription.stripeCustomerId) {
        return res.status(409).json({ message: 'Please refresh your billing details' });
      }
      if (isDowngradeToFree) {
        // A Free downgrade takes effect immediately, including during a trial.
        await stripe.subscriptions.cancel(sub.id);
      } else {
        const price = isYearly ? targetPlan.stripeYearlyPriceId : targetPlan.stripePriceId;
        if (!price) return res.status(400).json({ message: 'Price unavailable' });
        updated = await stripe.subscriptions.update(sub.id, {
          items: [{ id: sub.items.data[0].id, price }],
          metadata: { planId, billingCycle: isYearly ? 'yearly' : 'monthly', tenantId },
          payment_behavior: 'error_if_incomplete',
          proration_behavior: sub.status === 'trialing' ? 'none' : 'always_invoice',
        });
      }
    }
    const state = updated ? subscriptionState(updated) : {
      status: 'active', stripeSubscriptionId: 'free_returning_' + crypto.randomUUID(),
      cancelAtPeriodEnd: false, canceledAt: null, isYearly: false,
      currentPeriodStart: new Date(), currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
      // Retain the trial history when a former paying customer returns to Free.
      trialStart: existingSubscription.trialStart,
      trialEnd: existingSubscription.trialEnd,
    };

    if (!isDowngrade) {
      const restored = await storage.restoreSuspendedResources(tenantId);
      const upgradeStart = new Date();
      const upgradeEnd = state.currentPeriodEnd;
      await db.update(subscriptions)
        .set({
          planId: targetPlan.id,
          previousPlanId: existingSubscription.planId,
          ...state,
          downgradeTargetPlanId: null,
          downgradeScheduledAt: null,
          updatedAt: new Date(),
        })
        .where(and(eq(subscriptions.id, existingSubscription.id), eq(subscriptions.tenantId, tenantId)));

      // Log audit event
      try {
        await storage.logShopLimitEvent(
          tenantId,
          'limit_increased' as any,
          restored.restoredShops,
          targetPlan.maxShops ?? undefined,
          {
            eventType: 'plan_upgrade',
            previousPlan: currentPlan?.displayName,
            newPlan: targetPlan.displayName,
            restoredShops: restored.restoredShops,
            restoredUsers: restored.restoredUsers,
          }
        );
      } catch (auditError) {
        console.error('Failed to log upgrade audit event:', auditError);
      }

      // Send plan change notification email to account owner
      try {
        const { sendPlanChangeNotificationTask } = await import('../../src/trigger/planChangeNotification');
        await sendPlanChangeNotificationTask.trigger({
          changeType: 'upgrade',
          ownerEmail: req.user.email,
          ownerName: req.user.firstName ? `${req.user.firstName} ${req.user.lastName || ''}`.trim() : null,
          companyName: company?.name || null,
          previousPlanName: currentPlan?.displayName || 'No Plan',
          newPlanName: targetPlan.displayName,
          previousPrice: currentPlan?.price || '0.00',
          newPrice: isYearly && targetPlan.yearlyPrice ? targetPlan.yearlyPrice : targetPlan.price,
          billingCycle: isYearly ? 'yearly' : 'monthly',
          effectiveDate: upgradeStart.toISOString(),
          periodEndDate: upgradeEnd.toISOString(),
          restoredShops: restored.restoredShops || undefined,
          restoredUsers: restored.restoredUsers || undefined,
          featureChanges: buildFeatureChanges(currentPlan, targetPlan),
        });
        console.log('📧 [Upgrade] Plan change notification triggered for', req.user.email);
      } catch (notifyError) {
        console.error('Failed to trigger plan change notification:', notifyError);
        // Non-blocking: the upgrade still goes through
      }

      invalidateTenantPlanCache(tenantId);
      return res.json({
        message: `Successfully upgraded to ${targetPlan.displayName}`,
        plan: targetPlan.displayName,
        restoredShops: restored.restoredShops,
        restoredUsers: restored.restoredUsers,
      });
    }

    // === DOWNGRADE PATH ===

    // Suspend excess resources
    const suspended = await storage.suspendExcessResources(
      tenantId,
      targetPlan.maxShops,
      targetPlan.maxUsers,
    );

    // Update subscription plan
    const downgradeStart = new Date();
    const downgradeEnd = state.currentPeriodEnd;

    await db.update(subscriptions)
      .set({
        planId: targetPlan.id,
        previousPlanId: existingSubscription.planId,
        ...state,
        downgradeTargetPlanId: null,
        downgradeScheduledAt: null,
        updatedAt: new Date(),
      })
      .where(and(eq(subscriptions.id, existingSubscription.id), eq(subscriptions.tenantId, tenantId)));

    // Log audit event
    try {
      await storage.logShopLimitEvent(
        tenantId,
        'limit_exceeded' as any,
        suspended.suspendedShops,
        targetPlan.maxShops ?? undefined,
        {
          eventType: 'plan_downgrade',
          previousPlan: currentPlan?.displayName,
          newPlan: targetPlan.displayName,
          suspendedShops: suspended.suspendedShops,
          suspendedUsers: suspended.suspendedUsers,
          isDowngradeToFree,
        }
      );
    } catch (auditError) {
      console.error('Failed to log downgrade audit event:', auditError);
    }

    // Send plan change notification email to account owner
    try {
      const { sendPlanChangeNotificationTask } = await import('../../src/trigger/planChangeNotification');
      await sendPlanChangeNotificationTask.trigger({
        changeType: 'downgrade',
        ownerEmail: req.user.email,
        ownerName: req.user.firstName ? `${req.user.firstName} ${req.user.lastName || ''}`.trim() : null,
        companyName: company?.name || null,
        previousPlanName: currentPlan?.displayName || 'No Plan',
        newPlanName: targetPlan.displayName,
        previousPrice: currentPlan?.price || '0.00',
        newPrice: isYearly && targetPlan.yearlyPrice ? targetPlan.yearlyPrice : targetPlan.price,
        billingCycle: isYearly ? 'yearly' : 'monthly',
        effectiveDate: downgradeStart.toISOString(),
        periodEndDate: downgradeEnd.toISOString(),
        suspendedShops: suspended.suspendedShops || undefined,
        suspendedUsers: suspended.suspendedUsers || undefined,
        featureChanges: buildFeatureChanges(currentPlan, targetPlan),
      });
      console.log('📧 [Downgrade] Plan change notification triggered for', req.user.email);
    } catch (notifyError) {
      console.error('Failed to trigger plan change notification:', notifyError);
      // Non-blocking: the downgrade still goes through
    }

    invalidateTenantPlanCache(tenantId);
    res.json({
      message: `Successfully downgraded to ${targetPlan.displayName}`,
      plan: targetPlan.displayName,
      suspendedShops: suspended.suspendedShops,
      suspendedUsers: suspended.suspendedUsers,
    });
  } catch (error) {
    if (error instanceof Stripe.errors.StripeCardError) {
      return res.status(402).json({ message: 'Payment failed. Update your payment method and try again.' });
    }
    console.error('Upgrade subscription error:', error);
    res.status(500).json({ message: 'Failed to update subscription' });
  }
});

// Check if current tenant has an active subscription (used by frontend to gate plan selection)
subscriptionRoutes.get("/check-subscription", authenticateToken, async (req: any, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const tenantId = req.user.tenantId;

    // Users with placeholder or no tenant haven't paid yet — no subscription
    if (isPlaceholderTenant(tenantId)) {
      return res.json({
        hasSubscription: false, trialEligible: true,
        status: null,
      });
    }

    let subscription = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.tenantId, tenantId), with: { plan: true },
    });
    // Reconcile elapsed periods or a payment retry if a webhook was delayed.
    if (stripe && subscription?.stripeSubscriptionId.startsWith('sub_') &&
        ((subscription.status === 'trialing' && !hasAccess(subscription)) ||
         (subscription.status === 'active' && subscription.currentPeriodEnd <= new Date()) ||
         subscription.status === 'past_due')) {
      await handleSubscriptionUpdated({ id: subscription.stripeSubscriptionId });
      subscription = await db.query.subscriptions.findFirst({
        where: eq(subscriptions.tenantId, tenantId), with: { plan: true },
      });
    }

    res.json({
      hasSubscription: hasAccess(subscription),
      accessUntil: subscription?.status === 'trialing' ? subscription.trialEnd
        : subscription?.cancelAtPeriodEnd ? subscription.currentPeriodEnd : null,
      trialEligible: trialEligible(subscription),
      status: subscription?.status || null,
    });
  } catch (error) {
    console.error('Check subscription error:', error);
    res.status(500).json({ message: 'Failed to check subscription' });
  }
});

subscriptionRoutes.post('/confirm-checkout', authenticateToken, requireVerifiedEmail, async (req: any, res) => {
  if (!stripe) return res.status(503).json({ message: 'Billing is not configured' });
  const { sessionId } = req.body;
  if (typeof sessionId !== 'string' || !sessionId.startsWith('cs_')) {
    return res.status(400).json({ message: 'Invalid checkout session' });
  }
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.userId !== req.user.id) {
      return res.status(403).json({ message: 'Session does not belong to this account' });
    }
    await fulfillCheckout(session);
    res.json({ success: true });
  } catch (error) {
    checkoutFailure(res, error);
  }
});

// The return URL and Stripe webhook can arrive in either order. Validate the
// actual Stripe objects first, then provision and persist under the same lock.
async function fulfillCheckout(session: Stripe.Checkout.Session) {
  const { userId, planId, billingCycle, setupType, tenantId: expectedTenant, previousId } = session.metadata || {};
  const stripeCustomerId = stripeId(session.customer);
  if (!stripe || session.status !== 'complete' || !stripeCustomerId || !userId || !planId ||
      session.metadata?.app !== 'zendwise' || !['monthly', 'yearly'].includes(billingCycle)) {
    throw new CheckoutError(400, 'Invalid or incomplete checkout');
  }
  const plan = await db.query.subscriptionPlans.findFirst({ where: eq(subscriptionPlans.id, planId) });
  if (!plan?.isActive) throw new CheckoutError(404, 'Plan unavailable');
  const isYearly = billingCycle === 'yearly';
  const isNewSignup = setupType === 'new_signup';
  const now = new Date();
  const periodEnd = new Date(now);
  if (isYearly) periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  else periodEnd.setMonth(periodEnd.getMonth() + 1);
  let verified: Stripe.Subscription | undefined;
  const subId = stripeId(session.subscription);
  const intentId = stripeId(session.setup_intent);
  if (session.mode === 'setup' && Number(plan.price) === 0 && intentId) {
    const intent = await stripe.setupIntents.retrieve(intentId);
    if (intent.status !== 'succeeded' || stripeId(intent.customer) !== stripeCustomerId) {
      throw new CheckoutError(402, 'Card verification incomplete');
    }
  } else if (session.mode === 'subscription' && Number(plan.price) > 0 && subId &&
      ['paid', 'no_payment_required'].includes(session.payment_status)) {
    verified = await stripe.subscriptions.retrieve(subId);
    if (stripeId(verified.customer) !== stripeCustomerId || !matchesPlan(verified, plan, isYearly) ||
        !hasAccess(subscriptionState(verified)) || (session.payment_status !== 'paid' && verified.status !== 'trialing')) {
      throw new CheckoutError(402, 'Subscription could not be verified');
    }
  } else {
    throw new CheckoutError(402, 'Checkout has not been paid or verified');
  }

  const result = await db.transaction(async tx => {
    const user = await lockBilling(tx, userId);
    if (!isNewSignup && (!expectedTenant || user.tenantId !== expectedTenant)) {
      throw new CheckoutError(403, 'Workspace mismatch');
    }
    const tenantId = isPlaceholderTenant(user.tenantId) && isNewSignup
      ? await provisionTenantForUser(tx, userId) : user.tenantId;
    const existingSub = await tx.query.subscriptions.findFirst({ where: eq(subscriptions.tenantId, tenantId) });
    const stripeSubscriptionId = verified?.id || (previousId ? 'free_returning_' : 'free_') + intentId;
    if (existingSub?.stripeSubscriptionId === stripeSubscriptionId) {
      if (!hasAccess(existingSub)) throw new CheckoutError(409, 'Subscription is no longer active');
      return null;
    }
    if ((existingSub?.stripeCustomerId || user.stripeCustomerId) !== stripeCustomerId ||
        existingSub?.stripeSubscriptionId !== previousId || isPlaceholderTenant(tenantId)) {
      throw new CheckoutError(409, 'Checkout no longer matches your subscription');
    }
    const values = {
      tenantId, userId, planId, stripeSubscriptionId, stripeCustomerId, updatedAt: now,
      previousPlanId: existingSub?.planId ?? null,
      ...(verified ? subscriptionState(verified) : {
        status: 'active', currentPeriodStart: now, currentPeriodEnd: periodEnd, isYearly,
        cancelAtPeriodEnd: false, canceledAt: null,
        trialStart: existingSub?.trialStart, trialEnd: existingSub?.trialEnd,
      }),
    };
    if (existingSub) {
      await tx.update(subscriptions).set(values).where(eq(subscriptions.id, existingSub.id));
    } else {
      await tx.insert(subscriptions).values(values);
    }
    return { tenantId, existingSub };
  });
  if (!result) return;
  const { tenantId, existingSub } = result;
  invalidateTenantPlanCache(tenantId);
  if (isNewSignup) invalidateUserSecurity(userId, 'role_change', { tenantId });

  // If this is a plan change (not initial signup), send notification email
  if (existingSub && existingSub.planId !== planId) {
    try {
      const newPlan = await db.query.subscriptionPlans.findFirst({ where: eq(subscriptionPlans.id, planId) });
      const oldPlan = existingSub.planId
        ? await db.query.subscriptionPlans.findFirst({ where: eq(subscriptionPlans.id, existingSub.planId) })
        : null;

      if (newPlan) {
        const isUpgrade = parseFloat(newPlan.price) > parseFloat(oldPlan?.price || '0');
        const ownerUser = await db.query.betterAuthUser.findFirst({
          where: and(eq(betterAuthUser.id, userId), eq(betterAuthUser.tenantId, tenantId)),
        });

        const { sendPlanChangeNotificationTask } = await import('../../src/trigger/planChangeNotification');
        await sendPlanChangeNotificationTask.trigger({
          changeType: isUpgrade ? 'upgrade' : 'downgrade',
          ownerEmail: ownerUser?.email || session.customer_details?.email || '',
          ownerName: ownerUser?.firstName ? `${ownerUser.firstName} ${ownerUser.lastName || ''}`.trim() : null,
          companyName: null,
          previousPlanName: oldPlan?.displayName || 'Previous Plan',
          newPlanName: newPlan.displayName,
          previousPrice: oldPlan?.price || '0.00',
          newPrice: isYearly && newPlan.yearlyPrice ? newPlan.yearlyPrice : newPlan.price,
          billingCycle: isYearly ? 'yearly' : 'monthly',
          effectiveDate: now.toISOString(),
          periodEndDate: (verified ? subscriptionState(verified).currentPeriodEnd : periodEnd).toISOString(),
          featureChanges: buildFeatureChanges(oldPlan, newPlan),
        });
        console.log('📧 [Confirm Checkout] Plan change notification triggered for', ownerUser?.email || session.customer_details?.email || '');
      }
    } catch (notifyError) {
      console.error('Failed to trigger plan change notification from confirm-checkout:', notifyError);
    }
  }

  // Send admin notification email for new signups
  if (isNewSignup) {
    try {
      const { triggerNewSignupNotification } = await import('../lib/trigger');

      const ownerUser = await db.query.betterAuthUser.findFirst({
        where: and(eq(betterAuthUser.id, userId), eq(betterAuthUser.tenantId, tenantId)),
      });
      const tenant = await db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) });

      if (ownerUser && tenant) {
        await triggerNewSignupNotification({
          userName: ownerUser.name || ownerUser.email,
          userEmail: ownerUser.email,
          firstName: ownerUser.firstName || null,
          lastName: ownerUser.lastName || null,
          tenantName: tenant.name,
          tenantSlug: tenant.slug,
          tenantId,
          userId,
          planName: plan.displayName,
          planPrice: isYearly && plan.yearlyPrice ? plan.yearlyPrice : plan.price,
          billingCycle: isYearly ? 'yearly' : 'monthly',
          isFreePlan: parseFloat(plan.price) === 0,
          signupDate: new Date().toISOString(),
        });
        console.log(`📧 [Confirm Checkout] New signup notification triggered for ${ownerUser.email}`);
      }
    } catch (notifyError) {
      console.error('Failed to trigger new signup notification:', notifyError);
      // Non-fatal — don't block the checkout flow
    }
  }

}

// Webhook endpoint for Stripe events
subscriptionRoutes.post("/webhook", async (req: any, res) => {
  try {
    if (!stripe) {
      return res.status(500).json({ message: 'Stripe is not configured' });
    }

    const sig = req.headers['stripe-signature'];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!endpointSecret) {
      return res.status(500).json({ message: 'Webhook secret not configured' });
    }

    let event;

    try {
      event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
    } catch (err) {
      console.error('Webhook signature verification failed:', err);
      return res.status(400).json({ message: 'Invalid signature' });
    }

    // Handle the event
    switch (event.type) {
      case 'checkout.session.completed':
        if (event.data.object.metadata?.app === 'zendwise') {
          await fulfillCheckout(event.data.object);
        }
        break;
      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object);
        break;
      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object);
        break;
      case 'invoice.payment_succeeded':
        await handlePaymentSucceeded(event.data.object);
        break;
      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object);
        break;
      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    // A late completion for a replaced or canceled subscription cannot be retried into validity.
    if (error instanceof CheckoutError && [402, 403, 404, 409].includes(error.status)) {
      return res.json({ received: true, ignored: true });
    }
    console.error('Stripe webhook error:', error);
    res.status(500).json({ message: 'Webhook processing failed' });
  }
});

async function handleSubscriptionUpdated(event: Pick<Stripe.Subscription, 'id'>) {
  try {
    const dbSubscription = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.stripeSubscriptionId, event.id),
    });
    if (!dbSubscription || !stripe) return;
    const previousStatus = dbSubscription.status;
    // Fetch current state so a delayed trial event cannot reverse a renewal.
    const stripeSubscription = await stripe.subscriptions.retrieve(event.id);
    const priceId = stripeSubscription.items.data[0]?.price.id;
    const matchingPlan = priceId && await db.query.subscriptionPlans.findFirst({
      where: or(eq(subscriptionPlans.stripePriceId, priceId), eq(subscriptionPlans.stripeYearlyPriceId, priceId)),
    });
    const updateData = {
      ...subscriptionState(stripeSubscription), updatedAt: new Date(),
      ...(matchingPlan && matchingPlan.id !== dbSubscription.planId
        ? { previousPlanId: dbSubscription.planId, planId: matchingPlan.id } : {}),
    };
    await db.update(subscriptions).set(updateData)
      .where(eq(subscriptions.stripeSubscriptionId, stripeSubscription.id));
    invalidateTenantPlanCache(dbSubscription.tenantId);

    // Send subscription updated notification (only for meaningful status changes)
    if (previousStatus !== stripeSubscription.status || updateData.cancelAtPeriodEnd !== dbSubscription.cancelAtPeriodEnd) {
      try {
        const plan = await db.query.subscriptionPlans.findFirst({ where: eq(subscriptionPlans.id, updateData.planId || dbSubscription.planId) });
        const owner = await db.query.betterAuthUser.findFirst({
          where: and(eq(betterAuthUser.id, dbSubscription.userId), eq(betterAuthUser.tenantId, dbSubscription.tenantId)),
        });
        if (owner?.email && plan) {
          const { sendSubscriptionEventNotificationTask } = await import('../../src/trigger/subscriptionEventNotification');
          await sendSubscriptionEventNotificationTask.trigger({
            eventType: 'subscription_updated',
            ownerEmail: owner.email,
            ownerName: owner.firstName ? `${owner.firstName} ${owner.lastName || ''}`.trim() : null,
            planName: plan.displayName,
            planPrice: dbSubscription.isYearly && plan.yearlyPrice ? plan.yearlyPrice : plan.price,
            billingCycle: dbSubscription.isYearly ? 'yearly' : 'monthly',
            previousStatus,
            newStatus: stripeSubscription.status,
            cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end || false,
            periodEnd: updateData.currentPeriodEnd.toISOString(),
          });
          console.log('📧 [Webhook] Subscription updated notification triggered for', owner.email);
        }
      } catch (notifyError) {
        console.error('Failed to trigger subscription updated notification:', notifyError);
      }
    }
  } catch (error) {
    console.error('Error handling subscription updated:', error);
    throw error;
  }
}

async function handleSubscriptionDeleted(stripeSubscription: Stripe.Subscription) {
  try {
    const dbSubscription = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.stripeSubscriptionId, stripeSubscription.id),
    });

    if (!dbSubscription) {
      console.error('Subscription not found in database:', stripeSubscription.id);
      return;
    }

    await db.update(subscriptions)
      .set({
        status: 'canceled', cancelAtPeriodEnd: false,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.stripeSubscriptionId, stripeSubscription.id));
    invalidateTenantPlanCache(dbSubscription.tenantId);

    // Send cancellation notification
    try {
      const plan = await db.query.subscriptionPlans.findFirst({ where: eq(subscriptionPlans.id, dbSubscription.planId) });
      const owner = await db.query.betterAuthUser.findFirst({
        where: and(eq(betterAuthUser.id, dbSubscription.userId), eq(betterAuthUser.tenantId, dbSubscription.tenantId)),
      });
      if (owner?.email && plan) {
        const { sendSubscriptionEventNotificationTask } = await import('../../src/trigger/subscriptionEventNotification');
        await sendSubscriptionEventNotificationTask.trigger({
          eventType: 'subscription_cancelled',
          ownerEmail: owner.email,
          ownerName: owner.firstName ? `${owner.firstName} ${owner.lastName || ''}`.trim() : null,
          planName: plan.displayName,
          planPrice: dbSubscription.isYearly && plan.yearlyPrice ? plan.yearlyPrice : plan.price,
          billingCycle: dbSubscription.isYearly ? 'yearly' : 'monthly',
          cancelAtPeriodEnd: dbSubscription.cancelAtPeriodEnd || false,
          periodEnd: dbSubscription.currentPeriodEnd ? dbSubscription.currentPeriodEnd.toISOString() : undefined,
        });
        console.log('📧 [Webhook] Subscription cancelled notification triggered for', owner.email);
      }
    } catch (notifyError) {
      console.error('Failed to trigger subscription cancelled notification:', notifyError);
    }
  } catch (error) {
    console.error('Error handling subscription deleted:', error);
    throw error;
  }
}

async function handlePaymentSucceeded(invoice: any) {
  try {
    const id = stripeId(invoice.parent?.subscription_details?.subscription ?? invoice.subscription);
    if (!stripe || !id) return;
    const dbSubscription = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.stripeSubscriptionId, id),
    });
    if (!dbSubscription) return;
    const stripeSub = await stripe.subscriptions.retrieve(id);
    const state = subscriptionState(stripeSub);
    await db.update(subscriptions).set({ ...state, updatedAt: new Date() })
      .where(eq(subscriptions.stripeSubscriptionId, id));
    invalidateTenantPlanCache(dbSubscription.tenantId);
    if (state.status !== 'active' || !invoice.amount_paid) return;

    // Send payment success notification
    try {
      const plan = await db.query.subscriptionPlans.findFirst({ where: eq(subscriptionPlans.id, dbSubscription.planId) });
      const owner = await db.query.betterAuthUser.findFirst({
        where: and(eq(betterAuthUser.id, dbSubscription.userId), eq(betterAuthUser.tenantId, dbSubscription.tenantId)),
      });
      if (owner?.email && plan) {
        const { sendSubscriptionEventNotificationTask } = await import('../../src/trigger/subscriptionEventNotification');
        await sendSubscriptionEventNotificationTask.trigger({
          eventType: 'payment_succeeded',
          ownerEmail: owner.email,
          ownerName: owner.firstName ? `${owner.firstName} ${owner.lastName || ''}`.trim() : null,
          planName: plan.displayName,
          planPrice: dbSubscription.isYearly && plan.yearlyPrice ? plan.yearlyPrice : plan.price,
          billingCycle: dbSubscription.isYearly ? 'yearly' : 'monthly',
          invoiceAmount: invoice.amount_paid ? (invoice.amount_paid / 100).toFixed(2) : undefined,
          invoiceUrl: invoice.hosted_invoice_url || undefined,
          periodEnd: state.currentPeriodEnd.toISOString(),
        });
        console.log('📧 [Webhook] Payment success notification triggered for', owner.email);
      }
    } catch (notifyError) {
      console.error('Failed to trigger payment success notification:', notifyError);
    }
  } catch (error) {
    console.error('Error handling payment succeeded:', error);
    throw error;
  }
}

async function handlePaymentFailed(invoice: any) {
  try {
    const id = stripeId(invoice.parent?.subscription_details?.subscription ?? invoice.subscription);
    if (!stripe || !id) return;
    const dbSubscription = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.stripeSubscriptionId, id),
    });
    if (!dbSubscription) return;
    const stripeSub = await stripe.subscriptions.retrieve(id);
    const state = subscriptionState(stripeSub);
    await db.update(subscriptions).set({ ...state, updatedAt: new Date() })
      .where(eq(subscriptions.stripeSubscriptionId, id));
    invalidateTenantPlanCache(dbSubscription.tenantId);
    if (state.status !== 'past_due' && state.status !== 'unpaid') return;

    // Send payment failed notification
    try {
      const plan = await db.query.subscriptionPlans.findFirst({ where: eq(subscriptionPlans.id, dbSubscription.planId) });
      const owner = await db.query.betterAuthUser.findFirst({
        where: and(eq(betterAuthUser.id, dbSubscription.userId), eq(betterAuthUser.tenantId, dbSubscription.tenantId)),
      });
      if (owner?.email && plan) {
        const { sendSubscriptionEventNotificationTask } = await import('../../src/trigger/subscriptionEventNotification');
        await sendSubscriptionEventNotificationTask.trigger({
          eventType: 'payment_failed',
          ownerEmail: owner.email,
          ownerName: owner.firstName ? `${owner.firstName} ${owner.lastName || ''}`.trim() : null,
          planName: plan.displayName,
          planPrice: dbSubscription.isYearly && plan.yearlyPrice ? plan.yearlyPrice : plan.price,
          billingCycle: dbSubscription.isYearly ? 'yearly' : 'monthly',
          invoiceAmount: invoice.amount_due ? (invoice.amount_due / 100).toFixed(2) : undefined,
          periodEnd: state.currentPeriodEnd.toISOString(),
        });
        console.log('📧 [Webhook] Payment failed notification triggered for', owner.email);
      }
    } catch (notifyError) {
      console.error('Failed to trigger payment failed notification:', notifyError);
    }
  } catch (error) {
    console.error('Error handling payment failed:', error);
    throw error;
  }
}

// ─── Plan Change Notification Helpers ────────────────────────────────────────

/**
 * Build an array of feature-level changes between two subscription plans.
 * Returns a list of { name, oldValue, newValue } objects that are displayed
 * in the plan change notification email.
 */
function buildFeatureChanges(
  oldPlan: any | null | undefined,
  newPlan: any | null | undefined,
): Array<{ name: string; oldValue: string | number | null; newValue: string | number | null }> {
  if (!newPlan) return [];

  const changes: Array<{ name: string; oldValue: string | number | null; newValue: string | number | null }> = [];

  const formatLimit = (val: number | null | undefined): string | number | null => {
    if (val === null || val === undefined) return 'Unlimited';
    return val;
  };

  // Max shops
  const oldShops = formatLimit(oldPlan?.maxShops);
  const newShops = formatLimit(newPlan.maxShops);
  if (oldShops !== newShops) {
    changes.push({ name: 'Shop Limit', oldValue: oldShops, newValue: newShops });
  }

  // Max users
  const oldUsers = formatLimit(oldPlan?.maxUsers);
  const newUsers = formatLimit(newPlan.maxUsers);
  if (oldUsers !== newUsers) {
    changes.push({ name: 'User Limit', oldValue: oldUsers, newValue: newUsers });
  }

  // Monthly email limit
  const oldEmails = formatLimit(oldPlan?.monthlyEmailLimit);
  const newEmails = formatLimit(newPlan.monthlyEmailLimit);
  if (oldEmails !== newEmails) {
    changes.push({ name: 'Monthly Emails', oldValue: oldEmails, newValue: newEmails });
  }

  // Storage limit
  const oldStorage = formatLimit(oldPlan?.storageLimit);
  const newStorage = formatLimit(newPlan.storageLimit);
  if (oldStorage !== newStorage) {
    changes.push({ name: 'Storage Limit', oldValue: oldStorage, newValue: newStorage });
  }

  // Support level
  const oldSupport = oldPlan?.supportLevel || null;
  const newSupport = newPlan.supportLevel || null;
  if (oldSupport !== newSupport) {
    changes.push({ name: 'Support Level', oldValue: oldSupport, newValue: newSupport });
  }

  return changes;
}
