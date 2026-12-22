import { Router } from 'express';
import { authenticateToken, requireTenant, requireRole, requirePermission } from '../middleware/auth-middleware';
import { storage } from '../storage';

export const tenantLimitsRoutes = Router();

// Get tenant limits for a specific tenant
tenantLimitsRoutes.get('/:tenantId', authenticateToken, requireTenant, requirePermission('account_usage.view'), requireRole(['Owner', 'Administrator']), async (req: any, res) => {
  try {
    const { tenantId } = req.params;
    
    // Strict tenant isolation: users can only access their own tenant's limits
    if (req.user.tenantId !== tenantId) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const limits = await storage.getTenantLimits(tenantId);
    const currentLimits = await storage.checkShopLimits(tenantId);
    
    res.json({
      customLimits: limits,
      currentLimits,
      events: await storage.getShopLimitEvents(tenantId, { 
        eventType: undefined,
        fromDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
      })
    });
  } catch (error) {
    console.error('Get tenant limits error:', error);
    res.status(500).json({ message: 'Failed to get tenant limits' });
  }
});

// Subscription overrides are platform operations. Tenant users, including
// Owners, may inspect their limits but cannot grant themselves a larger plan.

// Get shop limit events for analytics
tenantLimitsRoutes.get('/:tenantId/events', authenticateToken, requireTenant, requirePermission('account_usage.view'), requireRole(['Owner', 'Administrator']), async (req: any, res) => {
  try {
    const { tenantId } = req.params;
    const { eventType, fromDate, toDate, limit = 50 } = req.query;
    
    // Strict tenant isolation: users can only access their own tenant's limits
    if (req.user.tenantId !== tenantId) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const filters: any = {};
    
    if (eventType) {
      filters.eventType = eventType;
    }
    
    if (fromDate) {
      filters.fromDate = new Date(fromDate as string);
    }
    
    if (toDate) {
      filters.toDate = new Date(toDate as string);
    }
    
    const events = await storage.getShopLimitEvents(tenantId, filters);
    
    res.json({
      events: events.slice(0, Number(limit)),
      total: events.length
    });
  } catch (error) {
    console.error('Get shop limit events error:', error);
    res.status(500).json({ message: 'Failed to get shop limit events' });
  }
});

// Get current shop usage and limits summary
tenantLimitsRoutes.get('/:tenantId/summary', authenticateToken, requireTenant, requirePermission('account_usage.view'), requireRole(['Owner', 'Administrator']), async (req: any, res) => {
  try {
    const { tenantId } = req.params;
    
    // Strict tenant isolation: users can only access their own tenant's limits
    if (req.user.tenantId !== tenantId) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const limits = await storage.checkShopLimits(tenantId);
    const customLimits = await storage.getTenantLimits(tenantId);
    const subscription = await storage.getTenantSubscription(tenantId);
    
    // Get recent events for trend analysis
    const recentEvents = await storage.getShopLimitEvents(tenantId, {
      fromDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Last 7 days
    });
    
    res.json({
      currentUsage: {
        shops: limits.currentShops,
        maxShops: limits.maxShops,
        canAddShop: limits.canAddShop,
        remainingShops: limits.maxShops ? limits.maxShops - limits.currentShops : null
      },
      planInfo: {
        name: limits.planName,
        isCustomLimit: limits.isCustomLimit,
        customLimitReason: limits.customLimitReason,
        expiresAt: limits.expiresAt
      },
      subscription: subscription ? {
        planName: subscription.plan.displayName,
        status: subscription.status,
        currentPeriodEnd: subscription.currentPeriodEnd
      } : null,
      customLimits,
      recentActivity: {
        totalEvents: recentEvents.length,
        eventsByType: recentEvents.reduce((acc, event) => {
          acc[event.eventType] = (acc[event.eventType] || 0) + 1;
          return acc;
        }, {} as Record<string, number>)
      }
    });
  } catch (error) {
    console.error('Get tenant limits summary error:', error);
    res.status(500).json({ message: 'Failed to get tenant limits summary' });
  }
});
