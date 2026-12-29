import { Router } from 'express';
import { db } from '../db';
import { sql, and, eq, inArray, desc, type SQL } from 'drizzle-orm';
import { betterAuthUser, tenants, companies, forms, betterAuthSession } from '@shared/schema';
import { authenticateToken, requireTenant, getAssignableRoles, requireRole, requirePermission, requirePlanFeature } from '../middleware/auth-middleware';
import { updateManagedUser, toggleManagedUser, deleteManagedUser } from './userRoutes';
import { changeManagedRole } from './roleRoutes';

export const adminRoutes = Router();

// Better Auth sessions belong to a user. Scope every query through their
// current membership and never serialize the session token.
const sessionOwner = eq(betterAuthSession.userId, betterAuthUser.id);

function sessionStats(tenantId: string) {
  return db.select({
    totalSessions: sql<number>`count(*)::int`,
    activeSessions: sql<number>`(count(*) filter (where ${betterAuthSession.expiresAt} > now()))::int`,
    expiredSessions: sql<number>`(count(*) filter (where ${betterAuthSession.expiresAt} <= now()))::int`,
  }).from(betterAuthSession).innerJoin(betterAuthUser, sessionOwner).where(eq(betterAuthUser.tenantId, tenantId));
}

async function sessionPage(where: SQL, limit: number, offset: number) {
  const rows = await db.select({
    id: betterAuthSession.id, deviceId: betterAuthSession.id,
    userId: betterAuthSession.userId,
    userAgent: sql<string | null>`case when ${betterAuthSession.userAgent} like 'Admin Impersonation%'
      then 'Admin Impersonation' else ${betterAuthSession.userAgent} end`,
    ipAddress: betterAuthSession.ipAddress, createdAt: betterAuthSession.createdAt,
    expiresAt: betterAuthSession.expiresAt,
    user: { id: betterAuthUser.id, email: betterAuthUser.email, role: betterAuthUser.role,
      firstName: betterAuthUser.firstName, lastName: betterAuthUser.lastName },
  }).from(betterAuthSession).innerJoin(betterAuthUser, sessionOwner).where(where)
    .orderBy(desc(betterAuthSession.createdAt)).limit(limit).offset(offset);
  const [total] = await db.select({ count: sql<number>`count(*)::int` })
    .from(betterAuthSession).innerJoin(betterAuthUser, sessionOwner).where(where);
  return { rows, total: total.count };
}

// Get session statistics
adminRoutes.get("/sessions/stats", authenticateToken, requireTenant, requirePermission('admin.view_sessions'), requireRole('Administrator'), async (req: any, res) => {
  try {
    const stats = await sessionStats(req.user.tenantId);
    res.json(stats[0]);
  } catch (error) {
    console.error('Get session stats error:', error);
    res.status(500).json({ message: 'Failed to get session statistics' });
  }
});


// Get all sessions (admin view)
adminRoutes.get("/sessions", authenticateToken, requireTenant, requirePermission('admin.view_sessions'), requireRole('Administrator'), async (req: any, res) => {
  try {
    const { page = 1, limit = 50, userId, deviceId, ipAddress } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = sql`${betterAuthUser.tenantId} = ${req.user.tenantId}`;

    if (userId) {
      whereClause = sql`${whereClause} AND ${betterAuthSession.userId} = ${userId}`;
    }

    if (deviceId) {
      whereClause = sql`${whereClause} AND ${betterAuthSession.id} = ${deviceId}`;
    }

    if (ipAddress) {
      whereClause = sql`${whereClause} AND ${betterAuthSession.ipAddress} = ${ipAddress}`;
    }

    const { rows, total } = await sessionPage(whereClause, Number(limit), offset);
    res.json({
      sessions: rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get admin sessions error:', error);
    res.status(500).json({ message: 'Failed to get sessions' });
  }
});


// Delete specific session (admin)
adminRoutes.delete("/sessions", authenticateToken, requireTenant, requirePermission('admin.manage_sessions'), requireRole('Administrator'), async (req: any, res) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({ message: 'Session ID required' });
    }

    // Do not terminate a peer or Owner session through the admin endpoint.
    const targets = db.select({ id: betterAuthUser.id }).from(betterAuthUser)
      .where(and(eq(betterAuthUser.tenantId, req.user.tenantId),
        inArray(betterAuthUser.role, getAssignableRoles(req.user.role))));
    const deletedSession = await db.delete(betterAuthSession)
      .where(and(eq(betterAuthSession.id, sessionId),
        inArray(betterAuthSession.userId, targets)))
      .returning({ id: betterAuthSession.id });

    if (deletedSession.length === 0) {
      return res.status(404).json({ message: 'Session not found' });
    }

    res.json({ message: 'Session deleted successfully' });
  } catch (error) {
    console.error('Delete admin session error:', error);
    res.status(500).json({ message: 'Failed to delete session' });
  }
});

// Get user statistics
adminRoutes.get("/users/stats", authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.view'), requireRole('Administrator'), async (req: any, res) => {
  try {
    const userStats = await db.select({
      totalUsers: sql<number>`count(*)`,
      activeUsers: sql<number>`count(*) filter (where is_active = true)`,
      verifiedUsers: sql<number>`count(*) filter (where email_verified = true)`,
      unverifiedUsers: sql<number>`count(*) filter (where email_verified = false)`,
    }).from(betterAuthUser).where(sql`${betterAuthUser.tenantId} = ${req.user.tenantId}`);

    const userStatsByRole = await db.select({
      role: betterAuthUser.role,
      count: sql<number>`count(*)`,
    }).from(betterAuthUser).where(sql`${betterAuthUser.tenantId} = ${req.user.tenantId}`).groupBy(betterAuthUser.role);

    res.json({
      totalUsers: userStats[0].totalUsers,
      activeUsers: userStats[0].activeUsers,
      usersByRole: userStatsByRole.reduce((acc, curr) => {
        acc[curr.role] = curr.count;
        return acc;
      }, {} as Record<string, number>),
      verifiedUsers: userStats[0].verifiedUsers,
      unverifiedUsers: userStats[0].unverifiedUsers,
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({ message: 'Failed to get user statistics' });
  }
});

// Get user limits
adminRoutes.get("/users/limits", authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.view'), requireRole('Administrator'), async (req: any, res) => {
  try {
    // Get current user count for this tenant
    const userCount = await db.select({
      count: sql<number>`count(*)`,
    }).from(betterAuthUser).where(sql`${betterAuthUser.tenantId} = ${req.user.tenantId}`);

    // For now, we'll use a simple limit system
    // In a real app, this would come from subscription data
    const maxUsers = 100; // Default limit
    const currentUsers = userCount[0].count;
    const canAddUser = currentUsers < maxUsers;

    res.json({
      canAddUser,
      currentUsers,
      maxUsers,
      planName: 'Professional', // This would come from subscription data
    });
  } catch (error) {
    console.error('Get user limits error:', error);
    res.status(500).json({ message: 'Failed to get user limits' });
  }
});

// Get user management data
adminRoutes.get("/users", authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.view'), requireRole('Administrator'), async (req: any, res) => {
  try {
    const { page = 1, limit = 50, role, emailVerified, search } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = sql`${betterAuthUser.tenantId} = ${req.user.tenantId}`;

    if (role) {
      whereClause = sql`${whereClause} AND ${betterAuthUser.role} = ${role}`;
    }

    if (emailVerified !== undefined) {
      whereClause = sql`${whereClause} AND ${betterAuthUser.emailVerified} = ${emailVerified === 'true'}`;
    }

    if (search) {
      whereClause = sql`${whereClause} AND (
        ${betterAuthUser.email} ILIKE ${`%${search}%`} OR
        ${betterAuthUser.firstName} ILIKE ${`%${search}%`} OR
        ${betterAuthUser.lastName} ILIKE ${`%${search}%`}
      )`;
    }

    const userResults = await db.query.betterAuthUser.findMany({
      where: whereClause,
      with: {
        tenant: {
          columns: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
      orderBy: sql`${betterAuthUser.createdAt} DESC`,
      limit: Number(limit),
      offset,
    });

    const totalCount = await db.select({
      count: sql<number>`count(*)`,
    }).from(betterAuthUser).where(whereClause);

    res.json({
      users: userResults.map(user => ({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        emailVerified: user.emailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        tenantId: user.tenantId,
        tenant: user.tenant,
        createdAt: user.createdAt,
        lastLogin: user.lastLoginAt,
      })),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: totalCount[0].count,
        pages: Math.ceil(totalCount[0].count / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get admin users error:', error);
    res.status(500).json({ message: 'Failed to get users' });
  }
});

// Legacy paths must use exactly the same policy and writes as the main API.
adminRoutes.put('/users/:userId', ...updateManagedUser);
adminRoutes.patch('/users/:userId/status', ...toggleManagedUser);
adminRoutes.patch('/users/:userId/role', ...changeManagedRole);
adminRoutes.delete('/users/:userId', ...deleteManagedUser);

// Get system statistics
adminRoutes.get("/stats", authenticateToken, requireTenant, requirePermission('admin.view_system_stats'), requireRole('Administrator'), async (req: any, res) => {
  try {
    const tenantId = req.user.tenantId;

    const [
      userStats,
      sessions,
      companyStats,
      formStats,
    ] = await Promise.all([
      // User statistics (tenant-scoped)
      db.select({
        totalUsers: sql<number>`count(*)`,
        verifiedUsers: sql<number>`count(*) filter (where email_verified = true)`,
        unverifiedUsers: sql<number>`count(*) filter (where email_verified = false)`,
        twoFactorUsers: sql<number>`count(*) filter (where two_factor_enabled = true)`,
      }).from(betterAuthUser).where(eq(betterAuthUser.tenantId, tenantId)),

      sessionStats(tenantId),

      // Company statistics (tenant-scoped)
      db.select({
        totalCompanies: sql<number>`count(*)`,
      }).from(companies).where(eq(companies.tenantId, tenantId)),

      // Form statistics (tenant-scoped)
      db.select({
        totalForms: sql<number>`count(*)`,
        publishedForms: sql<number>`count(*) filter (where published = true)`,
        draftForms: sql<number>`count(*) filter (where published = false)`,
      }).from(forms).where(eq(forms.tenantId, tenantId)),
    ]);

    res.json({
      users: userStats[0],
      sessions: sessions[0],
      companies: companyStats[0],
      forms: formStats[0],
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Get admin stats error:', error);
    res.status(500).json({ message: 'Failed to get system statistics' });
  }
});

// Get activity logs (if you have an activity log table)
adminRoutes.get("/activity", authenticateToken, requireTenant, requirePermission('admin.view_sessions'), requirePermission('activity.view'), requireRole('Administrator'), async (req: any, res) => {
  try {
    const { page = 1, limit = 50, userId, action, startDate, endDate } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    // This is a placeholder - you would need to implement an activity log table
    // For now, we'll return session activity as a proxy
    let whereClause = sql`${betterAuthUser.tenantId} = ${req.user.tenantId}`;

    if (userId) {
      whereClause = sql`${whereClause} AND ${betterAuthSession.userId} = ${userId}`;
    }

    if (startDate) {
      whereClause = sql`${whereClause} AND ${betterAuthSession.createdAt} >= ${new Date(startDate as string)}`;
    }

    if (endDate) {
      whereClause = sql`${whereClause} AND ${betterAuthSession.createdAt} <= ${new Date(endDate as string)}`;
    }

    const { rows, total } = await sessionPage(whereClause, Number(limit), offset);
    res.json({
      activities: rows.map(activity => ({
        id: activity.id,
        type: 'session_created',
        userId: activity.userId,
        user: activity.user,
        details: {
          deviceName: activity.userAgent,
          ipAddress: activity.ipAddress,
          userAgent: activity.userAgent,
        },
        timestamp: activity.createdAt,
      })),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get admin activity error:', error);
    res.status(500).json({ message: 'Failed to get activity logs' });
  }
});
