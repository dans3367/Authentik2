/**
 * Activity Logs API Routes
 * 
 * Provides endpoints for fetching activity logs with filtering and pagination.
 */

import { Router } from 'express';
import { db } from '../db';
import { gte, lte, sql, type SQL } from 'drizzle-orm';
import { activityLogs, betterAuthUser } from '@shared/schema';
import { authenticateToken, requireTenant, requirePermission } from '../middleware/auth-middleware';
import { activityLogQuerySchema } from '@shared/schema';
import { isAdmin } from '../utils/routeHelpers';

export const activityRoutes = Router();

/**
 * Validates and clamps pagination parameters
 */
function validatePaginationParams(limit?: string | string[], offset?: string | string[], maxLimit: number = 100) {
    const parsedLimit = parseInt(Array.isArray(limit) ? limit[0] : (limit || '20'), 10);
    const parsedOffset = parseInt(Array.isArray(offset) ? offset[0] : (offset || '0'), 10);
    
    // Check if values are valid finite integers
    if (!Number.isFinite(parsedLimit) || parsedLimit < 1 || parsedLimit > maxLimit) {
        throw new Error(`Invalid limit: must be a positive integer <= ${maxLimit}`);
    }
    
    if (!Number.isFinite(parsedOffset) || parsedOffset < 0) {
        throw new Error('Invalid offset: must be a non-negative integer');
    }
    
    return {
        limit: parsedLimit,
        offset: parsedOffset
    };
}

/**
 * Parses an optional ISO timestamp query param. Returns undefined when absent;
 * throws on a value that is not a valid date.
 */
function parseTime(value: unknown, name: string): Date | undefined {
    if (value === undefined || value === '') return undefined;
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) {
        throw new Error(`Invalid ${name}: must be an ISO 8601 timestamp`);
    }
    return date;
}

/**
 * The shared WHERE clause: always scoped to the caller's tenant, plus any of the
 * optional entity, action and time-range filters. The (tenant_id, created_at)
 * index serves the tenant + range part.
 */
function buildFilter(req: any, filters: {
    entityType?: unknown;
    entityId?: unknown;
    activityType?: unknown;
    startTime?: unknown;
    endTime?: unknown;
}): SQL {
    const start = parseTime(filters.startTime, 'startTime');
    const end = parseTime(filters.endTime, 'endTime');
    const conditions: SQL[] = [sql`${activityLogs.tenantId} = ${req.user.tenantId}`];
    if (filters.entityType) conditions.push(sql`${activityLogs.entityType} = ${String(filters.entityType)}`);
    if (filters.entityId) conditions.push(sql`${activityLogs.entityId} = ${String(filters.entityId)}`);
    if (filters.activityType) conditions.push(sql`${activityLogs.activityType} = ${String(filters.activityType)}`);
    // gte/lte serialize the Date through the column type; a raw Date in sql`` does not.
    if (start) conditions.push(gte(activityLogs.createdAt, start));
    if (end) conditions.push(lte(activityLogs.createdAt, end));
    return sql.join(conditions, sql` AND `);
}

/** Escapes LIKE wildcards so a search for "50%" matches the text literally. */
function likePattern(term: string) {
    return `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** Runs the paginated logs query and its count for a WHERE clause. */
async function fetchPage(req: any, whereClause: SQL, pagination: { limit: number; offset: number }) {
    const [logs, [countResult]] = await Promise.all([
        db.select(getActivityLogSelectFields(req))
            .from(activityLogs)
            .leftJoin(betterAuthUser, sql`${activityLogs.userId} = ${betterAuthUser.id} AND ${betterAuthUser.tenantId} = ${req.user.tenantId}`)
            .where(whereClause)
            .orderBy(sql`${activityLogs.createdAt} DESC`)
            .limit(pagination.limit)
            .offset(pagination.offset),
        db.select({ count: sql<number>`count(*)::int` })
            .from(activityLogs)
            .where(whereClause),
    ]);
    return buildPaginationResponse(logs, pagination, countResult.count, req);
}

function safeJsonParse(value: unknown) {
    if (value == null) {
        return null;
    }

    if (typeof value !== "string") {
        return value;
    }

    try {
        return JSON.parse(value);
    } catch (error) {
        console.error("[ActivityLogs] Failed to parse JSON payload", {
            length: value.length,
        });
        return null;
    }
}

function getActivityLogSelectFields(req: any) {
    return {
        id: activityLogs.id,
        tenantId: activityLogs.tenantId,
        userId: activityLogs.userId,
        entityType: activityLogs.entityType,
        entityId: activityLogs.entityId,
        entityName: activityLogs.entityName,
        activityType: activityLogs.activityType,
        description: activityLogs.description,
        changes: activityLogs.changes,
        metadata: activityLogs.metadata,
        createdAt: activityLogs.createdAt,
        // User fields
        userFirstName: betterAuthUser.firstName,
        userLastName: betterAuthUser.lastName,
        userEmail: betterAuthUser.email,
        userAvatarUrl: betterAuthUser.avatarUrl,
        // PII fields only for admin
        ...(isAdmin(req) ? {
            ipAddress: activityLogs.ipAddress,
            userAgent: activityLogs.userAgent,
        } : {}),
    };
}

function transformLogsWithUser(logs: any[], req: any) {
    return logs.map((log: any) => {
        const transformedLog: any = {
            id: log.id,
            tenantId: log.tenantId,
            userId: log.userId,
            entityType: log.entityType,
            entityId: log.entityId,
            entityName: log.entityName,
            activityType: log.activityType,
            description: log.description,
            changes: safeJsonParse(log.changes),
            metadata: safeJsonParse(log.metadata),
            createdAt: log.createdAt,
            user: log.userId ? {
                id: log.userId,
                firstName: log.userFirstName,
                lastName: log.userLastName,
                email: log.userEmail,
                avatarUrl: log.userAvatarUrl,
            } : {
                id: null,
                firstName: 'Deleted',
                lastName: 'User',
                email: null,
                avatarUrl: null,
            },
        };

        // Only include PII fields for admin users
        if (isAdmin(req)) {
            transformedLog.ipAddress = log.ipAddress;
            transformedLog.userAgent = log.userAgent;
        }

        return transformedLog;
    });
}

function buildPaginationResponse(logs: any[], pagination: { limit: number; offset: number }, total: number, req: any) {
    return {
        logs: transformLogsWithUser(logs, req),
        pagination: {
            limit: pagination.limit,
            offset: pagination.offset,
            total,
            hasMore: pagination.offset + logs.length < total,
        },
    };
}

/**
 * GET /api/activity-logs
 * Fetch activity logs with optional filtering by entity type, entity ID, activity type
 * Supports pagination via limit and offset query params
 */
activityRoutes.get("/", authenticateToken, requireTenant, requirePermission('activity.view'), async (req: any, res) => {
    try {
        const { entityType, entityId, activityType, limit, offset, startTime, endTime } = req.query;

        let paginationParams;
        let whereClause;
        try {
            paginationParams = validatePaginationParams(limit, offset);
            whereClause = buildFilter(req, { entityType, entityId, activityType, startTime, endTime });
        } catch (validationError: unknown) {
            return res.status(400).json({ message: validationError instanceof Error ? validationError.message : 'Invalid query parameters' });
        }

        res.json(await fetchPage(req, whereClause, paginationParams));
    } catch (error) {
        console.error('Get activity logs error:', error);
        res.status(500).json({ message: 'Failed to get activity logs' });
    }
});

/**
 * GET /api/activity-logs/search?q=
 * Case-insensitive text search over the description, entity name and type,
 * action and the changes/metadata JSON, with the same filters as GET /.
 */
activityRoutes.get("/search", authenticateToken, requireTenant, requirePermission('activity.view'), async (req: any, res) => {
    try {
        const { q, entityType, activityType, limit, offset, startTime, endTime } = req.query;
        const term = typeof q === 'string' ? q.trim() : '';
        if (!term) {
            return res.status(400).json({ message: 'Search query parameter "q" is required' });
        }

        let paginationParams;
        let filter;
        try {
            paginationParams = validatePaginationParams(limit, offset);
            filter = buildFilter(req, { entityType, activityType, startTime, endTime });
        } catch (validationError: unknown) {
            return res.status(400).json({ message: validationError instanceof Error ? validationError.message : 'Invalid query parameters' });
        }

        const pattern = likePattern(term);
        const matches = sql`(
            ${activityLogs.description} ILIKE ${pattern}
            OR ${activityLogs.entityName} ILIKE ${pattern}
            OR ${activityLogs.entityType} ILIKE ${pattern}
            OR ${activityLogs.activityType} ILIKE ${pattern}
            OR ${activityLogs.changes} ILIKE ${pattern}
            OR ${activityLogs.metadata} ILIKE ${pattern}
        )`;

        res.json(await fetchPage(req, sql`${filter} AND ${matches}`, paginationParams));
    } catch (error) {
        console.error('Search activity logs error:', error);
        res.status(500).json({ message: 'Failed to search activity logs' });
    }
});

/**
 * GET /api/activity-logs/stats
 * Counts by entity type, by action and by hour for a time range (default: last 30 days).
 */
activityRoutes.get("/stats", authenticateToken, requireTenant, requirePermission('activity.view'), async (req: any, res) => {
    try {
        const { startTime, endTime } = req.query;
        let filter;
        try {
            filter = buildFilter(req, {
                startTime: startTime || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
                endTime: endTime || new Date().toISOString(),
            });
        } catch (validationError: unknown) {
            return res.status(400).json({ message: validationError instanceof Error ? validationError.message : 'Invalid query parameters' });
        }

        const count = sql<number>`count(*)::int`;
        // created_at holds UTC wall-clock time (timestamp without time zone), as Drizzle reads it.
        const hour = sql`date_trunc('hour', ${activityLogs.createdAt})`;
        const [byEntityType, byActivityType, timeline] = await Promise.all([
            db.select({ entityType: activityLogs.entityType, count })
                .from(activityLogs).where(filter)
                .groupBy(activityLogs.entityType).orderBy(sql`count(*) DESC`),
            db.select({ activityType: activityLogs.activityType, count })
                .from(activityLogs).where(filter)
                .groupBy(activityLogs.activityType).orderBy(sql`count(*) DESC`),
            db.select({
                startTime: sql<string>`to_char(${hour}, 'YYYY-MM-DD"T"HH24:00:00"Z"')`,
                endTime: sql<string>`to_char(${hour} + interval '1 hour', 'YYYY-MM-DD"T"HH24:00:00"Z"')`,
                count,
            })
                .from(activityLogs).where(filter)
                .groupBy(hour).orderBy(hour),
        ]);

        res.json({ byEntityType, byActivityType, timeline });
    } catch (error) {
        console.error('Get activity stats error:', error);
        res.status(500).json({ message: 'Failed to get activity stats' });
    }
});

/**
 * GET /api/activity-logs/entity/:entityType/:entityId
 * Shorthand endpoint for fetching activities for a specific entity
 */
activityRoutes.get("/entity/:entityType/:entityId", authenticateToken, requireTenant, requirePermission('activity.view'), async (req: any, res) => {
    try {
        const { entityType, entityId } = req.params;
        const { limit, offset } = req.query;
        
        // Validate pagination parameters
        let paginationParams;
        try {
            paginationParams = validatePaginationParams(limit, offset);
        } catch (validationError: unknown) {
            return res.status(400).json({ message: validationError instanceof Error ? validationError.message : 'Invalid pagination parameters' });
        }

        const logs = await db.select(getActivityLogSelectFields(req))
            .from(activityLogs)
            .leftJoin(betterAuthUser, sql`${activityLogs.userId} = ${betterAuthUser.id} AND ${betterAuthUser.tenantId} = ${req.user.tenantId}`)
            .where(sql`${activityLogs.tenantId} = ${req.user.tenantId} 
                 AND ${activityLogs.entityType} = ${entityType} 
                 AND ${activityLogs.entityId} = ${entityId}`)
            .orderBy(sql`${activityLogs.createdAt} DESC`)
            .limit(paginationParams.limit)
            .offset(paginationParams.offset);

        // Get total count
        const [countResult] = await db.select({
            count: sql<number>`count(*)::int`,
        })
            .from(activityLogs)
            .where(sql`${activityLogs.tenantId} = ${req.user.tenantId} 
                 AND ${activityLogs.entityType} = ${entityType} 
                 AND ${activityLogs.entityId} = ${entityId}`);

        res.json(buildPaginationResponse(logs, paginationParams, countResult.count, req));
    } catch (error) {
        console.error('Get entity activity logs error:', error);
        res.status(500).json({ message: 'Failed to get activity logs' });
    }
});
