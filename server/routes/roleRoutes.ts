import { Router, type RequestHandler } from 'express';
import { authenticateToken, requireTenant, requireRole, requirePlanFeature, canManageRoles, requirePermission } from '../middleware/auth-middleware';
import { db } from '../db';
import { betterAuthUser, rolePermissions } from '@shared/schema';
import { sql, eq, and } from 'drizzle-orm';
import { invalidateUserSecurity, invalidateTenantSecurity } from '../utils/userSecurityCache';

import { DEFAULT_ROLE_PERMISSIONS, isRole, resolvePermissions, validOverrides } from '@shared/rolePermissions';

export const roleRoutes = Router();

// ─── Permission categories for UI grouping ───────────────────────────────────
const PERMISSION_CATEGORIES = [
  {
    key: 'users',
    label: 'User Management',
    description: 'Manage user accounts, roles, and access',
    icon: 'users',
    permissions: [
      { key: 'users.view', label: 'View Users', description: 'View user list and details' },
      { key: 'users.create', label: 'Create Users', description: 'Add new user accounts' },
      { key: 'users.edit', label: 'Edit Users', description: 'Modify user profiles and settings' },
      { key: 'users.delete', label: 'Delete Users', description: 'Remove user accounts' },
      { key: 'users.manage_roles', label: 'Manage Roles', description: 'Change user role assignments' },
      { key: 'users.toggle_status', label: 'Toggle Status', description: 'Activate or deactivate users' },
    ],
  },
  {
    key: 'shops',
    label: 'Shop Management',
    description: 'Manage shop locations and settings',
    icon: 'store',
    permissions: [
      { key: 'shops.view', label: 'View Shops', description: 'View shop list and details' },
      { key: 'shops.create', label: 'Create Shops', description: 'Add new shop locations' },
      { key: 'shops.edit', label: 'Edit Shops', description: 'Modify shop information' },
      { key: 'shops.delete', label: 'Delete Shops', description: 'Remove shop locations' },
      { key: 'shops.toggle_status', label: 'Toggle Status', description: 'Activate or deactivate shops' },
    ],
  },
  {
    key: 'billing',
    label: 'Billing & Subscriptions',
    description: 'Subscription plans, payments, and billing',
    icon: 'credit-card',
    permissions: [
      { key: 'billing.view', label: 'View Billing', description: 'View subscription and billing info' },
      { key: 'billing.manage_subscription', label: 'Manage Subscription', description: 'Upgrade, downgrade, cancel, or reactivate plans' },
      { key: 'billing.delete_account', label: 'Delete Account', description: 'Permanently delete the account and all data' },
    ],
  },
  {
    key: 'emails',
    label: 'Email System',
    description: 'Email sending, design, and management',
    icon: 'mail',
    permissions: [
      { key: 'emails.view', label: 'View Emails', description: 'View email history and logs' },
      { key: 'emails.send', label: 'Send Emails', description: 'Send individual emails' },
      { key: 'emails.view_status', label: 'View Status', description: 'View email system status' },
      { key: 'emails.manage_design', label: 'Manage Design', description: 'Edit master email design template' },
      { key: 'emails.manage_suppression', label: 'Manage Suppression', description: 'Manage email suppression lists' },
    ],
  },
  {
    key: 'newsletters',
    label: 'Newsletters',
    description: 'Newsletter creation and distribution',
    icon: 'newspaper',
    permissions: [
      { key: 'newsletters.view', label: 'View Newsletters', description: 'View newsletter list and content' },
      { key: 'newsletters.create', label: 'Create Newsletters', description: 'Create new newsletters' },
      { key: 'newsletters.send', label: 'Send Newsletters', description: 'Send and schedule newsletters' },
    ],
  },
  {
    key: 'contacts',
    label: 'Contacts',
    description: 'Customer contact management',
    icon: 'contact',
    permissions: [
      { key: 'contacts.view', label: 'View Contacts', description: 'View contact list and profiles' },
      { key: 'contacts.create', label: 'Create Contacts', description: 'Add new contacts' },
      { key: 'contacts.edit', label: 'Edit Contacts', description: 'Modify contact information' },
      { key: 'contacts.delete', label: 'Delete Contacts', description: 'Remove contacts' },
      { key: 'contacts.import', label: 'Import Contacts', description: 'Bulk import contacts' },
      { key: 'contacts.export', label: 'Export Contacts', description: 'Export contact data' },
    ],
  },
  {
    key: 'tags',
    label: 'Contact Tags',
    description: 'Tag management for organizing contacts',
    icon: 'tag',
    permissions: [
      { key: 'tags.view', label: 'View Tags', description: 'View available tags' },
      { key: 'tags.create', label: 'Create Tags', description: 'Create new tags' },
      { key: 'tags.edit', label: 'Edit Tags', description: 'Modify existing tags' },
      { key: 'tags.delete', label: 'Delete Tags', description: 'Remove tags' },
    ],
  },
  {
    key: 'forms',
    label: 'Forms',
    description: 'Form builder and submissions',
    icon: 'file-text',
    permissions: [
      { key: 'forms.view', label: 'View Forms', description: 'View forms and submissions' },
      { key: 'forms.create', label: 'Create Forms', description: 'Build new forms' },
      { key: 'forms.edit', label: 'Edit Forms', description: 'Modify existing forms' },
      { key: 'forms.delete', label: 'Delete Forms', description: 'Remove forms' },
    ],
  },
  {
    key: 'promotions',
    label: 'Offers',
    description: 'Discounts and deals to add to emails and forms',
    icon: 'percent',
    permissions: [
      { key: 'promotions.view', label: 'View Offers', description: 'View offer list' },
      { key: 'promotions.create', label: 'Create Offers', description: 'Create new offers' },
      { key: 'promotions.manage', label: 'Manage Offers', description: 'Edit and delete offers' },
    ],
  },
  {
    key: 'loyalty',
    label: 'Loyalty cards',
    description: 'Digital stamp cards and free items',
    icon: 'gift',
    permissions: [
      { key: 'loyalty.manage', label: 'Manage program', description: 'Design, publish and pause the loyalty card' },
      { key: 'loyalty.checkout', label: 'Use checkout', description: 'Give stamps and redeem rewards' },
    ],
  },
  {
    key: 'cards',
    label: 'Custom Cards',
    description: 'Custom card design and management',
    icon: 'image',
    permissions: [
      { key: 'cards.view', label: 'View Cards', description: 'View custom cards' },
      { key: 'cards.create', label: 'Create Cards', description: 'Design new cards' },
      { key: 'cards.edit', label: 'Edit Cards', description: 'Modify card designs' },
      { key: 'cards.manage_images', label: 'Manage Images', description: 'Upload and manage card images' },
    ],
  },
  {
    key: 'appointments',
    label: 'Appointments',
    description: 'Appointment scheduling and management',
    icon: 'calendar',
    permissions: [
      { key: 'appointments.view', label: 'View Appointments', description: 'View appointment calendar' },
      { key: 'appointments.create', label: 'Create Appointments', description: 'Schedule new appointments' },
      { key: 'appointments.edit', label: 'Edit Appointments', description: 'Modify appointment details' },
      { key: 'appointments.delete', label: 'Delete Appointments', description: 'Cancel and remove appointments' },
      { key: 'appointments.manage_reminders', label: 'Manage Reminders', description: 'Configure appointment reminders' },
      { key: 'appointments.manage_notes', label: 'Manage Notes', description: 'Add and edit appointment notes' },
      { key: 'appointments.send_reschedule', label: 'Send Reschedule', description: 'Send reschedule emails to customers' },
      { key: 'appointments.manage_availability', label: 'Manage Availability', description: "Edit other providers' availability schedules" },
    ],
  },
  {
    key: 'segments',
    label: 'Segments',
    description: 'Audience segmentation and lists',
    icon: 'layers',
    permissions: [
      { key: 'segments.view', label: 'View Segments', description: 'View segment lists' },
      { key: 'segments.create', label: 'Create Segments', description: 'Create new segments' },
      { key: 'segments.edit', label: 'Edit Segments', description: 'Modify segment criteria' },
      { key: 'segments.delete', label: 'Delete Segments', description: 'Remove segments' },
    ],
  },
  {
    key: 'templates',
    label: 'Templates',
    description: 'Email and content templates',
    icon: 'layout',
    permissions: [
      { key: 'templates.view', label: 'View Templates', description: 'View available templates' },
      { key: 'templates.create', label: 'Create Templates', description: 'Create new templates' },
      { key: 'templates.edit', label: 'Edit Templates', description: 'Modify existing templates' },
      { key: 'templates.delete', label: 'Delete Templates', description: 'Remove templates' },
      { key: 'templates.duplicate', label: 'Duplicate Templates', description: 'Copy existing templates' },
    ],
  },
  {
    key: 'birthdays',
    label: 'Birthdays',
    description: 'Birthday campaign management',
    icon: 'cake',
    permissions: [
      { key: 'birthdays.view', label: 'View Birthdays', description: 'View birthday calendar and campaigns' },
      { key: 'birthdays.manage', label: 'Manage Birthdays', description: 'Configure birthday automations' },
    ],
  },
  {
    key: 'activity',
    label: 'Activity Logs',
    description: 'System activity and audit trail',
    icon: 'activity',
    permissions: [
      { key: 'activity.view', label: 'View Activity', description: 'View system activity logs' },
    ],
  },
  {
    key: 'analytics',
    label: 'Analytics & Reports',
    description: 'Dashboards, reports, and data exports',
    icon: 'bar-chart',
    permissions: [
      { key: 'analytics.view_dashboard', label: 'View Dashboard', description: 'Access analytics dashboard' },
      { key: 'analytics.view_reports', label: 'View Reports', description: 'Access detailed reports' },
      { key: 'analytics.export', label: 'Export Data', description: 'Export analytics data' },
    ],
  },
  {
    key: 'account_usage',
    label: 'Account Usage',
    description: 'Account resource usage overview',
    icon: 'gauge',
    permissions: [
      { key: 'account_usage.view', label: 'View Usage', description: 'View account usage statistics' },
    ],
  },
  {
    key: 'admin',
    label: 'Admin Panel',
    description: 'System administration and health',
    icon: 'shield',
    permissions: [
      { key: 'admin.view_sessions', label: 'View Sessions', description: 'View active user sessions' },
      { key: 'admin.manage_sessions', label: 'Manage Sessions', description: 'Terminate user sessions' },
      { key: 'admin.view_system_stats', label: 'System Stats', description: 'View system-wide statistics' },
    ],
  },
  {
    key: 'settings',
    label: 'Settings',
    description: 'Application and security settings',
    icon: 'settings',
    permissions: [
      { key: 'settings.view', label: 'View Settings', description: 'View application settings' },
      { key: 'settings.edit', label: 'Edit Settings', description: 'Modify application settings' },
      { key: 'settings.manage_2fa', label: 'Manage 2FA', description: 'Configure two-factor authentication' },
    ],
  },
];

// GET /api/roles - Get all roles with their permissions and user counts
roleRoutes.get("/", authenticateToken, requireTenant, requireRole('Administrator'), requirePlanFeature('allowRolesManagement'), requirePermission('users.view'), async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;

    // Get user counts per role
    const roleCounts = await db
      .select({
        role: betterAuthUser.role,
        count: sql<number>`count(*)::int`,
      })
      .from(betterAuthUser)
      .where(eq(betterAuthUser.tenantId, tenantId))
      .groupBy(betterAuthUser.role);

    const roleCountMap: Record<string, number> = {};
    roleCounts.forEach((rc: { role: string; count: number }) => {
      roleCountMap[rc.role] = rc.count;
    });

    // Load any custom permission overrides for this tenant
    const rows = await db.query.rolePermissions.findMany({
      where: eq(rolePermissions.tenantId, tenantId),
    });
    const overrides = new Map(rows.filter(row => isRole(row.role) && row.role !== 'Owner')
      .map(row => [row.role, row.permissions]));
    const hasCustomPermissions = overrides.size > 0;

    const roleDefinitions = [
      { name: 'Owner', level: 4, description: 'Full system access with billing and subscription management' },
      { name: 'Administrator', level: 3, description: 'Full operational access without billing management' },
      { name: 'Manager', level: 2, description: 'Team and content management with limited admin access' },
      { name: 'Employee', level: 1, description: 'Basic access for day-to-day operations' },
    ];

    const roles = roleDefinitions.map(def => ({
      ...def,
      userCount: roleCountMap[def.name] || 0,
      permissions: resolvePermissions(def.name, overrides.get(def.name)),
      isSystem: true,
      isCustomized: overrides.has(def.name),
    }));

    // Count total permissions for stats
    const allPermissionKeys = Object.keys(DEFAULT_ROLE_PERMISSIONS['Owner']);
    const totalPermissions = allPermissionKeys.length;

    res.json({
      roles,
      permissionCategories: PERMISSION_CATEGORIES,
      hasCustomPermissions,
      totalPermissions,
      totalCategories: PERMISSION_CATEGORIES.length,
    });
  } catch (error) {
    console.error('Get roles error:', error);
    res.status(500).json({ message: 'Failed to get roles' });
  }
});

// PUT /api/roles/permissions - Save custom permissions for a role (Owner only)
roleRoutes.put("/permissions", authenticateToken, requireTenant, requireRole(['Owner']), requirePlanFeature('allowRolesManagement'), async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { role, permissions } = req.body;

    if (!isRole(role) || role === 'Owner') {
      return res.status(400).json({ message: 'Invalid role. Owner permissions cannot be customized.' });
    }

    if (!validOverrides(permissions)) {
      return res.status(400).json({ message: 'Expected known boolean permissions. Subscription management and account deletion are Owner-only.' });
    }

    const permissionsJson = JSON.stringify(permissions);

    // Upsert: insert or update
    try {
      await db.insert(rolePermissions).values({
        tenantId,
        role,
        permissions: permissionsJson,
        updatedAt: new Date(),
        updatedBy: req.user.id,
      }).onConflictDoUpdate({
        target: [rolePermissions.tenantId, rolePermissions.role],
        set: {
          permissions: permissionsJson,
          updatedAt: new Date(),
          updatedBy: req.user.id,
        },
      });

      // Invalidate all cached users in the tenant — permission matrix changed
      invalidateTenantSecurity(tenantId);

      res.json({
        message: `Permissions for ${role} updated successfully`,
        role,
      });
    } catch (e: any) {
      if (e.message?.includes('relation "role_permissions" does not exist')) {
        return res.status(503).json({
          message: 'role_permissions table is missing. Please run migrations.',
        });
      }
      throw e;
    }
  } catch (error) {
    console.error('Save permissions error:', error);
    res.status(500).json({ message: 'Failed to save permissions' });
  }
});

// POST /api/roles/permissions/reset - Reset a role's permissions to defaults (Owner only)
roleRoutes.post("/permissions/reset", authenticateToken, requireTenant, requireRole(['Owner']), requirePlanFeature('allowRolesManagement'), async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { role } = req.body;

    if (!isRole(role) || role === 'Owner') {
      return res.status(400).json({ message: 'Invalid role. Specify Administrator, Manager, or Employee.' });
    }

    await db.delete(rolePermissions).where(
      and(
        eq(rolePermissions.tenantId, tenantId),
        eq(rolePermissions.role, role)
      )
    );

    // Invalidate all cached users in the tenant — permission defaults restored
    invalidateTenantSecurity(tenantId);

    res.json({
      message: `Permissions for ${role} reset to defaults`,
      role,
      permissions: DEFAULT_ROLE_PERMISSIONS[role],
    });
  } catch (error) {
    console.error('Reset permissions error:', error);
    res.status(500).json({ message: 'Failed to reset permissions' });
  }
});

// POST /api/roles/permissions/reset-all - Reset ALL role permissions to defaults (Owner only)
roleRoutes.post("/permissions/reset-all", authenticateToken, requireTenant, requireRole(['Owner']), requirePlanFeature('allowRolesManagement'), async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;

    await db.delete(rolePermissions).where(
      eq(rolePermissions.tenantId, tenantId)
    );

    // Invalidate all cached users in the tenant — all permissions reset
    invalidateTenantSecurity(tenantId);

    res.json({
      message: 'All role permissions reset to defaults',
    });
  } catch (error) {
    console.error('Reset all permissions error:', error);
    res.status(500).json({ message: 'Failed to reset permissions' });
  }
});

// GET /api/roles/users - Get users grouped by role
roleRoutes.get("/users", authenticateToken, requireTenant, requireRole('Administrator'), requirePlanFeature('allowRolesManagement'), requirePermission('users.view'), async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;

    const users = await db.query.betterAuthUser.findMany({
      where: eq(betterAuthUser.tenantId, tenantId),
      columns: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: (user: any, { asc }: any) => [asc(user.role), asc(user.firstName)],
    });

    // Group users by role
    const usersByRole: Record<string, typeof users> = {
      Owner: [],
      Administrator: [],
      Manager: [],
      Employee: [],
    };

    users.forEach((user: any) => {
      const role = user.role || 'Employee';
      if (isRole(role)) {
        usersByRole[role].push(user);
      }
    });

    res.json({ usersByRole });
  } catch (error) {
    console.error('Get role users error:', error);
    res.status(500).json({ message: 'Failed to get users by role' });
  }
});

// PATCH /api/roles/users/:userId/role - Update a user's role
export const changeManagedRole: RequestHandler[] = [authenticateToken, requireTenant, requireRole('Administrator'), requirePlanFeature('allowRolesManagement'), requirePlanFeature('allowUsersManagement'), requirePermission('users.manage_roles'), async (req: any, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;
    const tenantId = req.user.tenantId;

    // Check if user exists and belongs to the same tenant
    const existingUser = await db.query.betterAuthUser.findFirst({
      where: and(
        eq(betterAuthUser.id, userId),
        eq(betterAuthUser.tenantId, tenantId)
      ),
    });

    if (!existingUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Cannot change own role
    if (userId === req.user.id) {
      return res.status(400).json({ message: 'Cannot change your own role' });
    }

    if (!await canManageRoles(req, existingUser.role, role)) {
      return res.status(403).json({ message: 'Cannot modify or assign this role' });
    }
    const [updated] = await db.update(betterAuthUser)
      .set({ role, updatedAt: new Date() })
      .where(and(
        eq(betterAuthUser.id, userId),
        eq(betterAuthUser.tenantId, tenantId),
        eq(betterAuthUser.role, existingUser.role),
      )).returning({ id: betterAuthUser.id });
    if (!updated) return res.status(409).json({ message: 'Membership changed. Refresh and try again.' });

    // Invalidate security cache — role changed
    invalidateUserSecurity(userId, 'role_change', {
      tenantId,
      performedBy: req.user.id,
      req,
    });

    res.json({
      message: `User role updated to ${role} successfully`,
      userId,
      role,
    });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ message: 'Failed to update user role' });
  }
}];
roleRoutes.patch("/users/:userId/role", ...changeManagedRole);
