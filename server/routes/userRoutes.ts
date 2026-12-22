import { Router, type RequestHandler } from 'express';
import { authenticateToken, requireTenant, requirePermission, requirePlanFeature, canManageRoles, requestPermissions } from '../middleware/auth-middleware';
import { validatePasswordStrength } from '../middleware/security-enhanced';
import { storage } from '../storage';
import { db } from '../db';
import { betterAuthUser, betterAuthSession, updateUserSchema, refreshTokens, shops, createUserSchema, temp2faSessions, type User } from '@shared/schema';
import { defaultThemeSchema } from '@shared/newsletterV2';
import { sql, eq, and } from 'drizzle-orm';
import { invalidateUserSecurity } from '../utils/userSecurityCache';

export const userRoutes = Router();

// Keep the management API independent of new authentication or billing columns.
function userSummary(user: User) {
  const { id, name, firstName, lastName, email, emailVerified, avatarUrl, role, isActive,
    suspendedByDowngrade, suspendedAt, twoFactorEnabled, lastLoginAt, createdAt, updatedAt } = user;
  return { id, name, firstName, lastName, email, emailVerified, avatarUrl, role, isActive,
    suspendedByDowngrade, suspendedAt, twoFactorEnabled, lastLoginAt, createdAt, updatedAt };
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function revokeSessions(tx: Transaction, userId: string) {
  await tx.delete(betterAuthSession).where(eq(betterAuthSession.userId, userId));
  await tx.delete(temp2faSessions).where(eq(temp2faSessions.userId, userId));
  await tx.delete(refreshTokens).where(eq(refreshTokens.userId, userId));
}

// Match the membership that was authorized, including status. A concurrent
// promotion or suspension must not be undone by an older form submission.
async function updateMember(user: User, changes: Partial<User>) {
  return db.transaction(async tx => {
    const [updated] = await tx.update(betterAuthUser).set(changes)
      .where(and(
        eq(betterAuthUser.id, user.id),
        eq(betterAuthUser.tenantId, user.tenantId),
        eq(betterAuthUser.role, user.role),
        sql`${betterAuthUser.isActive} is not distinct from ${user.isActive}`,
      )).returning({ id: betterAuthUser.id });
    if (updated && (changes.isActive === false || changes.emailVerified === false)) {
      await revokeSessions(tx, user.id);
    }
    return updated;
  });
}


// Get current user's dashboard layout
userRoutes.get("/dashboard-layout", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const user = await db.query.betterAuthUser.findFirst({
      where: and(
        eq(betterAuthUser.id, req.user.id),
        eq(betterAuthUser.tenantId, req.user.tenantId)
      ),
      columns: { dashboardLayout: true },
    });
    res.json({ layout: user?.dashboardLayout ?? null });
  } catch (error) {
    console.error('Get dashboard layout error:', error);
    res.status(500).json({ message: 'Failed to get dashboard layout' });
  }
});

// Update current user's dashboard layout (self-service)
userRoutes.patch("/dashboard-layout", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const { cardOrder, cardSizes, cardVisibility, showMascot } = req.body ?? {};
    const layout: NonNullable<User["dashboardLayout"]> = {};

    if (showMascot !== undefined) {
      if (typeof showMascot !== "boolean") {
        return res.status(400).json({ message: 'showMascot must be a boolean' });
      }
      layout.showMascot = showMascot;
    }

    if (Array.isArray(cardOrder)) {
      const cleaned = cardOrder
        .filter((v: unknown): v is string => typeof v === 'string' && v.length <= 64)
        .slice(0, 50);
      layout.cardOrder = cleaned;
    }

    if (cardSizes && typeof cardSizes === 'object' && !Array.isArray(cardSizes)) {
      const sizes: Record<string, number> = {};
      for (const [k, v] of Object.entries(cardSizes)) {
        if (typeof k !== 'string' || k.length > 64) continue;
        if (typeof v !== 'number' || !Number.isFinite(v)) continue;
        sizes[k] = Math.max(1, Math.min(12, Math.round(v)));
      }
      layout.cardSizes = sizes;
    }

    if (cardVisibility && typeof cardVisibility === 'object' && !Array.isArray(cardVisibility)) {
      const visibility: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(cardVisibility)) {
        if (typeof k !== 'string' || k.length > 64) continue;
        if (typeof v !== 'boolean') continue;
        visibility[k] = v;
      }
      layout.cardVisibility = visibility;
    }

    if (!Object.keys(layout).length) {
      return res.status(400).json({ message: 'At least one dashboard preference is required' });
    }

    // Merge in the database so a card edit and a personal setting saved
    // from different tabs cannot overwrite each other.
    const [updated] = await db.update(betterAuthUser)
      .set({
        dashboardLayout: sql`coalesce(${betterAuthUser.dashboardLayout}, '{}'::jsonb) || ${JSON.stringify(layout)}::jsonb`,
        updatedAt: new Date(),
      })
      .where(and(
        eq(betterAuthUser.id, req.user.id),
        eq(betterAuthUser.tenantId, req.user.tenantId)
      ))
      .returning({ layout: betterAuthUser.dashboardLayout });

    if (!updated) return res.status(404).json({ message: 'User not found' });
    res.json(updated);
  } catch (error) {
    console.error('Update dashboard layout error:', error);
    res.status(500).json({ message: 'Failed to update dashboard layout' });
  }
});

// Get current user's remembered shop selection (null = "All Shops")
userRoutes.get("/shop-preference", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const user = await db.query.betterAuthUser.findFirst({
      where: and(
        eq(betterAuthUser.id, req.user.id),
        eq(betterAuthUser.tenantId, req.user.tenantId)
      ),
      columns: { lastSelectedShopId: true },
    });
    res.json({ shopId: user?.lastSelectedShopId ?? null });
  } catch (error) {
    console.error('Get shop preference error:', error);
    res.status(500).json({ message: 'Failed to get shop preference' });
  }
});

// Update current user's remembered shop selection.
// Body: { shopId: string | null }. Non-null values must belong to the caller's tenant.
userRoutes.patch("/shop-preference", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { shopId } = req.body ?? {};

    if (shopId !== null && typeof shopId !== 'string') {
      return res.status(400).json({ message: 'shopId must be a string or null' });
    }

    if (shopId) {
      const shop = await db
        .select({ id: shops.id })
        .from(shops)
        .where(and(eq(shops.id, shopId), eq(shops.tenantId, tenantId)))
        .limit(1);
      if (shop.length === 0) {
        return res.status(400).json({ message: 'Shop not found or does not belong to your organization' });
      }
    }

    await db.update(betterAuthUser)
      .set({ lastSelectedShopId: shopId ?? null, updatedAt: new Date() })
      .where(and(
        eq(betterAuthUser.id, req.user.id),
        eq(betterAuthUser.tenantId, tenantId)
      ));

    res.json({ shopId: shopId ?? null });
  } catch (error) {
    console.error('Update shop preference error:', error);
    res.status(500).json({ message: 'Failed to update shop preference' });
  }
});

// Get the theme the current user's new newsletters start with (null = no default)
userRoutes.get("/newsletter-theme", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const user = await db.query.betterAuthUser.findFirst({
      where: and(
        eq(betterAuthUser.id, req.user.id),
        eq(betterAuthUser.tenantId, req.user.tenantId)
      ),
      columns: { defaultNewsletterTheme: true },
    });
    // A theme that has since been retired counts as no default.
    const saved = defaultThemeSchema.safeParse({ theme: user?.defaultNewsletterTheme ?? null });
    res.json(saved.success ? saved.data : { theme: null });
  } catch (error) {
    console.error('Get default newsletter theme error:', error);
    res.status(500).json({ message: 'Failed to get default newsletter theme' });
  }
});

// Update the current user's default newsletter theme. Body: { theme: string | null }
userRoutes.patch("/newsletter-theme", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const parsed = defaultThemeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'theme must be a newsletter theme or null' });
    }
    await db.update(betterAuthUser)
      .set({ defaultNewsletterTheme: parsed.data.theme, updatedAt: new Date() })
      .where(and(
        eq(betterAuthUser.id, req.user.id),
        eq(betterAuthUser.tenantId, req.user.tenantId)
      ));
    res.json(parsed.data);
  } catch (error) {
    console.error('Update default newsletter theme error:', error);
    res.status(500).json({ message: 'Failed to update default newsletter theme' });
  }
});

// Update current user's profile (self-service)
userRoutes.patch("/profile", authenticateToken, requireTenant, async (req: any, res) => {
  console.log('📝 [Profile] Update request received:', {
    userId: req.user.id,
    body: req.body
  });
  try {
    const { firstName, lastName, email, language, timezone, theme, menuExpanded, avatarUrl } = req.body;
    const userId = req.user.id;
    const tenantId = req.user.tenantId;

    // Validate input
    const hasValidField =
      (firstName !== undefined && firstName !== null && firstName.trim() !== '') ||
      (lastName !== undefined && lastName !== null && lastName.trim() !== '') ||
      (email !== undefined && email !== null && email.trim() !== '') ||
      (language !== undefined && language !== null && typeof language === 'string' && language.trim() !== '') ||
      (timezone !== undefined && timezone !== null && typeof timezone === 'string' && timezone.trim() !== '') ||
      (theme !== undefined && theme !== null && typeof theme === 'string' && ['light', 'dark', 'system'].includes(theme)) ||
      (menuExpanded !== undefined && menuExpanded !== null && typeof menuExpanded === 'boolean') ||
      (avatarUrl !== undefined && avatarUrl !== null && typeof avatarUrl === 'string' && avatarUrl.trim() !== '');

    if (!hasValidField) {
      return res.status(400).json({ message: 'At least one field with a valid value is required' });
    }

    // Check if user exists
    const existingUser = await db.query.betterAuthUser.findFirst({
      where: and(
        eq(betterAuthUser.id, userId),
        eq(betterAuthUser.tenantId, tenantId)
      ),
    });

    if (!existingUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Build update object
    const updateData: Record<string, any> = {
      updatedAt: new Date(),
    };

    // Check if email is already taken by another user
    if (email && email !== existingUser.email) {
      const emailCheck = await db.query.betterAuthUser.findFirst({
        where: and(
          eq(betterAuthUser.email, email),
          eq(betterAuthUser.tenantId, tenantId)
        ),
      });

      if (emailCheck) {
        return res.status(400).json({ message: 'Email is already in use' });
      }

      // Email changed — require re-verification
      updateData.emailVerified = false;
      updateData.emailVerificationToken = null;
      updateData.emailVerificationExpires = null;
    }

    if (firstName !== undefined && firstName.trim()) updateData.firstName = firstName.trim();
    if (lastName !== undefined && lastName.trim()) updateData.lastName = lastName.trim();
    if (email !== undefined && email.trim()) updateData.email = email.trim();
    if (language !== undefined && language !== null && typeof language === 'string' && language.trim() !== '') updateData.language = language.trim();
    if (timezone !== undefined && timezone !== null && typeof timezone === 'string' && timezone.trim() !== '') updateData.timezone = timezone.trim();
    if (theme !== undefined && theme !== null && typeof theme === 'string' && ['light', 'dark', 'system'].includes(theme)) updateData.theme = theme;
    if (menuExpanded !== undefined && menuExpanded !== null && typeof menuExpanded === 'boolean') updateData.menuExpanded = menuExpanded;
    if (avatarUrl !== undefined) {
      if (typeof avatarUrl !== 'string' || avatarUrl.length > 2048) {
        return res.status(400).json({ message: 'avatarUrl must be a string of 2048 characters or fewer' });
      }
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(avatarUrl);
      } catch {
        return res.status(400).json({ message: 'avatarUrl must be a well-formed URL' });
      }
      if (parsedUrl.protocol !== 'https:') {
        return res.status(400).json({ message: 'avatarUrl must use the https:// scheme' });
      }
      updateData.avatarUrl = avatarUrl;
    }

    // Also update the name field for compatibility
    if (firstName !== undefined || lastName !== undefined) {
      const newFirstName = firstName !== undefined ? firstName : existingUser.firstName;
      const newLastName = lastName !== undefined ? lastName : existingUser.lastName;
      updateData.name = `${newFirstName || ''} ${newLastName || ''}`.trim();
    }

    console.log('📝 [Profile] Update data:', updateData);

    // Update user profile
    const [updatedUser] = await db.update(betterAuthUser)
      .set(updateData)
      .where(and(eq(betterAuthUser.id, userId), eq(betterAuthUser.tenantId, tenantId)))
      .returning();
    if (!updatedUser) return res.status(404).json({ message: 'User not found' });

    // Invalidate security cache — language or other cached fields may have changed
    invalidateUserSecurity(userId, 'profile_update', {
      tenantId,
      req,
    });

    res.json({
      message: 'Profile updated successfully',
      user: { ...userSummary(updatedUser), language: updatedUser.language, timezone: updatedUser.timezone,
        theme: updatedUser.theme, menuExpanded: updatedUser.menuExpanded, tenantId }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

// Provider pickers only need active IDs and names. Reserve management
// fields and inactive users for callers with access to the user directory.
userRoutes.get("/assignable", authenticateToken, requireTenant, requirePermission(['appointments.view', 'users.view']), async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;
    const permissions = await requestPermissions(req);
    if (!permissions['users.view']) {
      const users = await db.select({ id: betterAuthUser.id, name: betterAuthUser.name })
        .from(betterAuthUser)
        .where(and(eq(betterAuthUser.tenantId, tenantId), eq(betterAuthUser.isActive, true)))
        .orderBy(betterAuthUser.name);
      return res.json({ users });
    }
    const rows = await db
      .select({
        id: betterAuthUser.id,
        name: betterAuthUser.name,
        email: betterAuthUser.email,
        role: betterAuthUser.role,
        isActive: betterAuthUser.isActive,
      })
      .from(betterAuthUser)
      .where(eq(betterAuthUser.tenantId, tenantId));

    // Order by role hierarchy (Owner → Administrator → Manager → Employee),
    // then name/email for stable display.
    const roleOrder: Record<string, number> = {
      Owner: 0,
      Administrator: 1,
      Manager: 2,
      Employee: 3,
    };
    rows.sort((a, b) => {
      const ra = roleOrder[a.role ?? ''] ?? 99;
      const rb = roleOrder[b.role ?? ''] ?? 99;
      if (ra !== rb) return ra - rb;
      const an = (a.name || a.email || '').toLowerCase();
      const bn = (b.name || b.email || '').toLowerCase();
      return an.localeCompare(bn);
    });

    res.json({ users: rows });
  } catch (error) {
    console.error('Get assignable users error:', error);
    res.status(500).json({ message: 'Failed to get assignable users' });
  }
});

// Get users for tenant
userRoutes.get("/", authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.view'), async (req: any, res) => {
  try {
    const { search, role, status, showInactive } = req.query;

    const filters = {
      search: search as string | undefined,
      role: (role && ['Owner', 'Administrator', 'Manager', 'Employee'].includes(role as string))
        ? role as 'Owner' | 'Administrator' | 'Manager' | 'Employee'
        : undefined,
      status: (status === 'active' || status === 'inactive') ? status : undefined,
      showInactive: showInactive === 'true'
    };

    const users = await storage.getAllUsers(req.user.tenantId, filters);

    res.json({ users: users.map(userSummary) });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Failed to get users' });
  }
});

// Create new user
userRoutes.post("/", authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.create'), async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;

    // Validate user limits before creating
    try {
      await storage.validateUserCreation(tenantId);
    } catch (limitError: any) {
      return res.status(403).json({ message: limitError.message });
    }

    // Validate and sanitize input via schema (prevents mass-assignment of sensitive fields)
    let parsedBody: any;
    try {
      parsedBody = createUserSchema.parse(req.body);
    } catch (validationError: any) {
      return res.status(400).json({ message: validationError.errors?.[0]?.message || 'Invalid input' });
    }

    if (!await canManageRoles(req, parsedBody.role)) {
      return res.status(403).json({ message: 'You cannot create a user with that role' });
    }
    if (parsedBody.role !== 'Employee' && (!(await requestPermissions(req))['users.manage_roles'] ||
        !(await storage.getTenantPlan(tenantId)).allowRolesManagement)) {
      return res.status(403).json({ message: 'Role assignment is not allowed' });
    }

    // Check for duplicate email within the tenant
    const existingUser = await storage.getUserByEmail(parsedBody.email, tenantId);
    if (existingUser) {
      return res.status(400).json({ message: "User's email is already registered" });
    }

    const user = await storage.createUserAsAdmin(parsedBody, tenantId);

    res.status(201).json({
      message: 'User created successfully',
      user: userSummary(user)
    });
  } catch (error: any) {
    console.error('Create user error:', error);

    // Handle PostgreSQL duplicate key error (including Drizzle-wrapped errors)
    const dbError = error?.cause ?? error;
    if (dbError?.code === '23505' && dbError?.constraint === 'better_auth_user_email_unique') {
      return res.status(400).json({
        message: "User's email is already registered"
      });
    }

    // Log detailed error for server-side debugging
    console.error('Create user failed:', {
      error: error.message,
      stack: error.stack,
      tenantId: req.user.tenantId
    });

    res.status(500).json({ message: 'Failed to create user' });
  }
});

// Get user statistics
userRoutes.get("/stats", authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.view'), async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;

    // Get user statistics with role breakdown
    const stats = await db
      .select({
        totalUsers: sql<number>`count(*)::int`,
        activeUsers: sql<number>`count(*) filter (where ${betterAuthUser.isActive} = true)::int`,
        inactiveUsers: sql<number>`count(*) filter (where ${betterAuthUser.isActive} = false)::int`,
        ownerCount: sql<number>`count(*) filter (where ${betterAuthUser.role} = 'Owner')::int`,
        adminCount: sql<number>`count(*) filter (where ${betterAuthUser.role} = 'Administrator')::int`,
        managerCount: sql<number>`count(*) filter (where ${betterAuthUser.role} = 'Manager')::int`,
        employeeCount: sql<number>`count(*) filter (where ${betterAuthUser.role} = 'Employee')::int`,
      })
      .from(betterAuthUser)
      .where(eq(betterAuthUser.tenantId, tenantId));

    const result = stats[0];

    res.json({
      totalUsers: result.totalUsers,
      activeUsers: result.activeUsers,
      inactiveUsers: result.inactiveUsers,
      usersByRole: {
        Owner: result.ownerCount,
        Administrator: result.adminCount,
        Manager: result.managerCount,
        Employee: result.employeeCount,
      }
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({ message: 'Failed to get user statistics' });
  }
});

// Get user limits and plan information
userRoutes.get("/limits", authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.view'), async (req: any, res) => {
  try {
    const limits = await storage.checkUserLimits(req.user.tenantId);
    res.json(limits);
  } catch (error) {
    console.error('Get user limits error:', error);
    res.status(500).json({ message: 'Failed to get user limits' });
  }
});

// Update user (full update)
export const updateManagedUser: RequestHandler[] = [authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.edit'), async (req: any, res) => {
  try {
    const { userId } = req.params;
    const parsed = updateUserSchema.partial({ isActive: true }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Invalid user update' });
    const { firstName, lastName, email, role, isActive } = parsed.data;

    // Check if user exists and belongs to the same tenant
    const existingUser = await db.query.betterAuthUser.findFirst({
      where: and(
        eq(betterAuthUser.id, userId),
        eq(betterAuthUser.tenantId, req.user.tenantId)
      ),
    });

    if (!existingUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!await canManageRoles(req, existingUser.role, role)) {
      return res.status(403).json({ message: 'Cannot edit or assign this role' });
    }
    const permissions = await requestPermissions(req);
    if (role !== existingUser.role && (!permissions['users.manage_roles'] ||
        !(await storage.getTenantPlan(req.user.tenantId)).allowRolesManagement)) {
      return res.status(403).json({ message: 'Role assignment is not allowed' });
    }
    if (isActive !== undefined && isActive !== existingUser.isActive && !permissions['users.toggle_status']) {
      return res.status(403).json({ message: 'Cannot change account status' });
    }

    // Check if email is already taken by another user in the same tenant
    if (email !== existingUser.email) {
      const emailCheck = await db.query.betterAuthUser.findFirst({
        where: and(
          eq(betterAuthUser.email, email),
          eq(betterAuthUser.tenantId, req.user.tenantId)
        ),
      });

      if (emailCheck) {
        return res.status(400).json({ message: 'Email is already in use' });
      }
    }

    // When activating a previously inactive user, check user limits
    const targetIsActive = isActive ?? existingUser.isActive;
    const wasInactive = existingUser.isActive !== true;
    if (targetIsActive && wasInactive) {
      try {
        await storage.validateUserCreation(req.user.tenantId);
      } catch (limitError: any) {
        return res.status(403).json({
          message: limitError.message || 'User limit reached for your current plan. Please upgrade to activate more users.',
          code: 'USER_LIMIT_REACHED'
        });
      }
    }

    // Build update data
    const updateData: Record<string, any> = {
      firstName,
      lastName,
      email,
      role,
      isActive: targetIsActive,
      ...(email !== existingUser.email && { emailVerified: false, emailVerificationToken: null, emailVerificationExpires: null }),
      updatedAt: new Date(),
    };

    // If activating a user that was suspended by downgrade, clear the suspension flag
    if (targetIsActive && existingUser.suspendedByDowngrade) {
      updateData.suspendedByDowngrade = false;
      updateData.suspendedAt = null;
    }

    // Update user
    if (!await updateMember(existingUser, updateData)) {
      return res.status(409).json({ message: 'Membership changed. Refresh and try again.' });
    }

    // Invalidate security cache — role or status may have changed
    invalidateUserSecurity(userId, 'role_change', {
      tenantId: req.user.tenantId,
      performedBy: req.user.id,
      req,
    });

    res.json({ message: 'User updated successfully' });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ message: 'Failed to update user' });
  }
}];
userRoutes.put("/:userId", ...updateManagedUser);

// Update user status (active/inactive)
export const toggleManagedUser: RequestHandler[] = [authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.toggle_status'), async (req: any, res) => {
  try {
    const { userId } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ message: 'isActive must be a boolean value' });
    }

    // Check if user exists and belongs to the same tenant
    const user = await db.query.betterAuthUser.findFirst({
      where: and(
        eq(betterAuthUser.id, userId),
        eq(betterAuthUser.tenantId, req.user.tenantId)
      ),
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent deactivating the current user
    if (userId === req.user.id && !isActive) {
      return res.status(400).json({ message: 'Cannot deactivate your own account' });
    }

    if (!await canManageRoles(req, user.role)) {
      return res.status(403).json({ message: 'Cannot change the status of this user' });
    }

    // When activating a user, check if the user limit has been reached
    if (isActive) {
      try {
        await storage.validateUserCreation(req.user.tenantId);
      } catch (limitError: any) {
        return res.status(403).json({
          message: limitError.message || 'User limit reached for your current plan. Please upgrade to activate more users.',
          code: 'USER_LIMIT_REACHED'
        });
      }
    }

    // Update user status
    const updateData: Record<string, any> = {
      isActive,
      updatedAt: new Date(),
    };

    // An explicit choice replaces the plan lock: a user deactivated by hand must not
    // come back on the next upgrade
    if (user.suspendedByDowngrade) {
      updateData.suspendedByDowngrade = false;
      updateData.suspendedAt = null;
    }

    if (!await updateMember(user, updateData)) {
      return res.status(409).json({ message: 'Membership changed. Refresh and try again.' });
    }

    // Invalidate security cache — isActive changed
    invalidateUserSecurity(userId, 'status_change', {
      tenantId: req.user.tenantId,
      performedBy: req.user.id,
      req,
    });

    res.json({
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      userId,
      isActive
    });
  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({ message: 'Failed to update user status' });
  }
}];
userRoutes.patch("/:userId/status", ...toggleManagedUser);

// Delete user
export const deleteManagedUser: RequestHandler[] = [authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.delete'), async (req: any, res) => {
  try {
    const { userId } = req.params;

    // Check if user exists and belongs to the same tenant
    const user = await db.query.betterAuthUser.findFirst({
      where: and(
        eq(betterAuthUser.id, userId),
        eq(betterAuthUser.tenantId, req.user.tenantId)
      ),
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent deleting the current user
    if (user.id === req.user.id) {
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }

    if (!await canManageRoles(req, user.role)) {
      return res.status(403).json({ message: 'Cannot delete this user' });
    }

    const [deleted] = await db.delete(betterAuthUser)
      .where(and(
        eq(betterAuthUser.id, userId),
        eq(betterAuthUser.tenantId, req.user.tenantId),
        eq(betterAuthUser.role, user.role),
      )).returning({ id: betterAuthUser.id });
    if (!deleted) return res.status(409).json({ message: 'Membership changed. Refresh and try again.' });

    // Invalidate security cache for deleted user
    invalidateUserSecurity(userId, 'user_deleted', {
      tenantId: req.user.tenantId,
      performedBy: req.user.id,
      req,
    });

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ message: 'Failed to delete user' });
  }
}];
userRoutes.delete("/:userId", ...deleteManagedUser);

// Set password for a user (Manager+)
// Owner accounts can only have their password set by the same owner
userRoutes.post("/:userId/set-password", authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.edit'), async (req: any, res) => {
  try {
    const { userId } = req.params;
    const { password, confirmPassword } = req.body;
    const tenantId = req.user.tenantId;
    const currentUserId = req.user.id;

    if (!password || !confirmPassword) {
      return res.status(400).json({ message: 'Password and confirmation are required' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match' });
    }

    // Validate password strength using shared validator
    const strengthCheck = validatePasswordStrength(password);
    if (!strengthCheck.valid) {
      return res.status(400).json({ message: 'Password does not meet security requirements', errors: strengthCheck.errors });
    }

    // Find the target user
    const targetUser = await db.query.betterAuthUser.findFirst({
      where: and(
        eq(betterAuthUser.id, userId),
        eq(betterAuthUser.tenantId, tenantId)
      ),
    });

    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (currentUserId !== targetUser.id && !await canManageRoles(req, targetUser.role)) {
      return res.status(403).json({ message: 'Cannot change the password of this user' });
    }

    // Hash new password using Better Auth's native hashing (scrypt)
    const { hashPassword } = await import('better-auth/crypto');
    const hashedPassword = await hashPassword(password);

    const changed = await db.transaction(async tx => {
      const [target] = await tx.select({ id: betterAuthUser.id }).from(betterAuthUser)
        .where(and(eq(betterAuthUser.id, userId), eq(betterAuthUser.tenantId, tenantId),
          eq(betterAuthUser.role, targetUser.role))).for('update');
      if (!target) return false;
      await tx.execute(
        sql`UPDATE better_auth_account SET password = ${hashedPassword}, updated_at = NOW() WHERE user_id = ${userId} AND provider_id = 'credential'`
      );
      if (currentUserId !== userId) await revokeSessions(tx, userId);
      return true;
    });
    if (!changed) return res.status(409).json({ message: 'Membership changed. Refresh and try again.' });

    console.log(`✅ [Set Password] Password set for user ${targetUser.email} by ${req.user.email}`);
    res.json({ message: 'Password has been set successfully' });
  } catch (error) {
    console.error('Set password error:', error);
    res.status(500).json({ message: 'Failed to set password' });
  }
});
