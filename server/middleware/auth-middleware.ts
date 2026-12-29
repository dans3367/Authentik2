import { Request, Response, NextFunction } from 'express';
import { db } from '../db';
import { betterAuthUser, tenants, companies, rolePermissions } from '@shared/schema';
import { eq, and, sql } from 'drizzle-orm';
import { auth } from '../auth';
import { fromNodeHeaders } from 'better-auth/node';
import { storage } from '../storage';
import { lightPlanApiBlock } from '@shared/planFeatures';
import { DEFAULT_ROLE_PERMISSIONS, getAssignableRoles, isRole, resolvePermissions, ROLE_HIERARCHY, type Permission, type Permissions } from '@shared/rolePermissions';
export { DEFAULT_ROLE_PERMISSIONS, getAssignableRoles, ROLE_HIERARCHY };

// Better Auth session-based authentication middleware
export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  role: string;
  tenantId: string;
  language?: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
  authSessionId?: string;
}

const placeholderIds = new Set([
  '00000000-0000-0000-0000-000000000000',
  '2f6f5ec2-a56f-47d0-887d-c6b9c1bb56ff',
]);

export function validTenantId(id: string): boolean {
  return typeof id === 'string' && !placeholderIds.has(id.toLowerCase()) &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

// Shared by signed requests and deferred jobs that must recheck the sender.
export async function getMembership(userId: string) {
  const [member] = await db.select({
    id: betterAuthUser.id,
    role: betterAuthUser.role,
    tenantId: betterAuthUser.tenantId,
    isActive: betterAuthUser.isActive,
    language: betterAuthUser.language,
    tenantActive: tenants.isActive,
    deletionScheduledAt: tenants.deletionScheduledAt,
    // A legacy tenant may have multiple users labelled Owner. Only the
    // recorded company owner can exercise that authority. Before company
    // creation, require a single unambiguous Owner.
    validOwner: sql<boolean>`case when ${betterAuthUser.role} = 'Owner' then
      not exists (select 1 from ${companies} where ${companies.tenantId} = ${betterAuthUser.tenantId}
        and ${companies.ownerId} <> ${betterAuthUser.id})
      and (exists (select 1 from ${companies} where ${companies.tenantId} = ${betterAuthUser.tenantId})
        or not exists (select 1 from ${betterAuthUser} other_user
          where other_user.tenant_id = ${betterAuthUser.tenantId} and other_user.role = 'Owner'
            and other_user.id <> ${betterAuthUser.id}))
      else true end`,
  }).from(betterAuthUser).leftJoin(tenants, eq(tenants.id, betterAuthUser.tenantId))
    .where(eq(betterAuthUser.id, userId));
  return member;
}

export const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    // Revalidate the signed session and membership on every request. In-process
    // caches cannot see revocations, demotions or deactivations on another worker.
    // Only /get-session can send the matching refreshed cookie to the client.
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
      query: { disableRefresh: true },
    });
    if (!session) return res.status(401).json({ message: 'Authentication required' });
    const sessionUser = session.user;
    const member = await getMembership(sessionUser.id);

    if (!member) return res.status(401).json({ message: 'User not found' });
    if (member.isActive !== true || !isRole(member.role)) {
      return res.status(403).json({ message: 'Inactive account or invalid role' });
    }
    // Pre-checkout signups may only use identity and checkout routes. All
    // tenant-scoped routes reject these placeholders in requireTenant.
    if (placeholderIds.has(member.tenantId)) {
      if (member.role !== 'Owner') return res.status(403).json({ message: 'Invalid signup' });
    } else if (!validTenantId(member.tenantId) || member.validOwner !== true ||
               (member.tenantActive !== true && !member.deletionScheduledAt)) {
      return res.status(403).json({ message: 'Invalid or inactive tenant membership' });
    }

    // Use session data for display-only fields (avoids fetching unnecessary columns)
    let firstName: string | undefined = sessionUser.firstName || undefined;
    let lastName: string | undefined = sessionUser.lastName || undefined;

    // Fallback to parsing name if fields are missing
    if (!firstName && !lastName && sessionUser.name) {
      const nameParts = sessionUser.name.split(' ');
      firstName = nameParts[0];
      lastName = nameParts.slice(1).join(' ') || undefined;
    }

    // Create authenticated user object using DB-authoritative security fields
    // and session-sourced display fields
    const authUser: AuthUser = {
      id: member.id,
      email: sessionUser.email,
      name: sessionUser.name || undefined,
      firstName,
      lastName,
      role: member.role,
      tenantId: member.tenantId,
      language: member.language || 'en',
    };

    req.user = authUser;
    req.authSessionId = session.session.id;

    // Pending-deletion gate: if the tenant has been scheduled for deletion,
    // only a narrow whitelist of endpoints is usable (so the Owner can still
    // check status, cancel, export data, or log out).
    if (member.deletionScheduledAt) {
      const allowedDuringDeletion = [
        '/api/account/deletion-status',
        '/api/account/cancel-deletion',
        '/api/account/export',
        '/api/auth/logout',
      ];
      // req.originalUrl is the full URL including query string — strip ?...
      const pathname = (req.originalUrl || '').split('?')[0];
      const isAllowed = allowedDuringDeletion.includes(pathname);
      if (!isAllowed) {
        return res.status(403).json({
          code: 'TENANT_PENDING_DELETION',
          message: 'This account is scheduled for deletion.',
          scheduledPurgeAt: member.deletionScheduledAt,
        });
      }
    }

    next();
  } catch (error) {
    console.error('Authentication middleware error:', error);
    res.status(500).json({ message: 'Authentication service error' });
  }
};

export const requireRole = (minimum: string | string[]) => {
  const roles = Array.isArray(minimum) ? minimum : [minimum];
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const { role } = req.user;
    if (!isRole(role) || !roles.every(isRole) ||
        !roles.some(required => ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[required])) {
      return res.status(403).json({ message: 'Insufficient permissions for this action' });
    }
    next();
  };
};

export const requireExactRole = (allowed: string | string[]) => {
  const roles = Array.isArray(allowed) ? allowed : [allowed];
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    if (!isRole(req.user.role) || !roles.every(isRole) || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'This action is not available for your role' });
    }
    next();
  };
};

export async function getEffectivePermissions(role: string, tenantId: string): Promise<Permissions> {
  if (!isRole(role) || !validTenantId(tenantId)) throw new Error('Invalid membership');
  if (role === 'Owner') return resolvePermissions(role);
  const row = await db.query.rolePermissions.findFirst({
    where: and(eq(rolePermissions.tenantId, tenantId), eq(rolePermissions.role, role)),
    columns: { permissions: true },
  });
  // Only an absent override means defaults. Never restore revoked privileges
  // when the database is unavailable or the stored policy cannot be parsed.
  return resolvePermissions(role, row?.permissions);
}

// Resolve once per request, including when several independent gates apply.
const policies = new WeakMap<AuthRequest, Promise<Permissions>>();
export function requestPermissions(req: AuthRequest): Promise<Permissions> {
  if (!req.user) throw new Error('Authentication required');
  let policy = policies.get(req);
  if (!policy) {
    policy = getEffectivePermissions(req.user.role, req.user.tenantId);
    policies.set(req, policy);
  }
  return policy;
}

// A lower rank can have additional tenant grants. Never allow a caller to
// create, take control of, or delegate an account with powers they lack.
export async function canManageRoles(req: AuthRequest, ...targets: string[]): Promise<boolean> {
  if (!req.user) return false;
  const { role, tenantId } = req.user;
  const assignable = getAssignableRoles(role);
  if (!targets.every(target => isRole(target) && assignable.includes(target))) return false;
  if (role === 'Owner') return true;
  const caller = await requestPermissions(req);
  for (const target of new Set(targets)) {
    const policy = await getEffectivePermissions(target, tenantId);
    if (Object.entries(policy).some(([key, granted]) => granted && !caller[key as Permission])) return false;
  }
  return true;
}

// Arrays mean any one of the listed permissions. Chain gates to require all.
export const requirePermission = (permission: Permission | Permission[]) => {
  const keys = Array.isArray(permission) ? permission : [permission];
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    if (!isRole(req.user.role) || !validTenantId(req.user.tenantId)) {
      return res.status(403).json({ message: 'Invalid membership' });
    }
    try {
      const policy = await requestPermissions(req);
      if (!keys.every(key => Object.hasOwn(policy, key)) || !keys.some(key => policy[key] === true)) {
        return res.status(403).json({ message: 'Insufficient permissions for this action' });
      }
    } catch (error) {
      console.error('Failed to resolve role permissions', error);
      return res.status(503).json({ message: 'Could not verify permissions' });
    }
    next();
  };
};

/**
 * Requires the signed-in user to have verified their email. The client routes
 * unverified users to /pending-verification, but the server must enforce it
 * too: otherwise anyone can sign up with an address they don't own, skip
 * verification and provision a paid tenant under it. Reads the DB directly
 * so a fresh verification is seen at once.
 */
export const requireVerifiedEmail = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  try {
    const user = await db.query.betterAuthUser.findFirst({
      where: eq(betterAuthUser.id, req.user.id),
      columns: { emailVerified: true },
    });
    if (!user?.emailVerified) {
      return res.status(403).json({ message: 'Please verify your email address first.', code: 'EMAIL_NOT_VERIFIED' });
    }
    next();
  } catch (error) {
    console.error('requireVerifiedEmail error:', error);
    res.status(500).json({ message: 'Failed to check email verification' });
  }
};

export const requireTenant = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  if (!validTenantId(req.user.tenantId)) {
    return res.status(403).json({ message: 'Valid tenant membership required' });
  }

  // The Light plan only covers contacts, birthdays and yearly contact. Checking here
  // covers every tenant route, whichever router it lives in.
  const feature = lightPlanApiBlock(req.method, req.originalUrl);
  if (feature) {
    try {
      if (await storage.isLightTenant(req.user.tenantId)) {
        return res.status(403).json({
          message: `The Light plan does not include this feature (${feature}). Please upgrade to use it.`,
          upgradeRequired: true,
          currentPlan: 'Light Plan',
          feature,
        });
      }
    } catch (error) {
      console.error('Light plan check error:', error);
      return res.status(500).json({ message: 'Failed to verify plan features' });
    }
  }

  // Add tenant context to request for easier access in route handlers
  (req as any).tenantId = req.user.tenantId;
  (req as any).userId = req.user.id;

  next();
};

// Advanced tenant validation middleware with tenant existence check
export const requireValidTenant = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  if (!validTenantId(req.user.tenantId)) {
    return res.status(403).json({ message: 'Valid tenant membership required' });
  }

  // Verify tenant exists in database
  try {
    // Verify tenant exists in database
    const tenant = await db.query.tenants.findFirst({
      where: eq(tenants.id, req.user.tenantId),
    });

    if (!tenant) {
      return res.status(404).json({
        message: 'Tenant not found'
      });
    }

    if (!tenant.isActive) {
      return res.status(403).json({
        message: 'Tenant is inactive'
      });
    }
  } catch (error) {
    console.error('Tenant validation error:', error);
    return res.status(500).json({ message: 'Tenant validation failed' });
  }

  // Add tenant context to request for easier access in route handlers
  (req as any).tenantId = req.user.tenantId;
  (req as any).userId = req.user.id;

  next();
};

// Shop access gating middleware
// Blocks access when the tenant's plan has maxShops === 0 (e.g. Free plan)
export const requireShopAccess = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user || !req.user.tenantId) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const plan = await storage.getTenantPlan(req.user.tenantId);

    if (plan.maxShops === 0) {
      return res.status(403).json({
        message: `Your current plan (${plan.planName}) does not include additional shops. Please upgrade to access this feature.`,
        upgradeRequired: true,
        currentPlan: plan.planName,
        feature: 'shops',
      });
    }

    next();
  } catch (error) {
    console.error('Shop access check error:', error);
    return res.status(500).json({ message: 'Failed to verify plan features' });
  }
};

// Plan-based feature gating middleware
// Checks the tenant's subscription plan and blocks access if the feature is not available.
// Usage: requirePlanFeature('allowUsersManagement') or requirePlanFeature('allowRolesManagement')
export const requirePlanFeature = (feature: 'allowUsersManagement' | 'allowRolesManagement') => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    if (!req.user.tenantId) {
      return res.status(400).json({ message: 'Tenant ID is required' });
    }

    try {
      const plan = await storage.getTenantPlan(req.user.tenantId);

      if (!plan[feature]) {
        const featureLabel = feature === 'allowUsersManagement' ? 'user management' : 'roles & permissions management';
        return res.status(403).json({
          message: `Your current plan (${plan.planName}) does not include ${featureLabel}. Please upgrade to access this feature.`,
          upgradeRequired: true,
          currentPlan: plan.planName,
          feature,
        });
      }

      next();
    } catch (error) {
      console.error('Plan feature check error:', error);
      return res.status(500).json({ message: 'Failed to verify plan features' });
    }
  };
};
