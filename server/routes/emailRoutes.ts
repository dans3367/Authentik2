import { senderRoutes } from './email/senderRoutes';
import { Router } from 'express';
import { unsubscribeRoutes } from './email/unsubscribe';
import { enhancedEmailService } from '../emailService';
import { authenticateToken, requireTenant, requireRole, requirePermission } from '../middleware/auth-middleware';

export const emailRoutes = Router();
emailRoutes.use('/sender', senderRoutes);

emailRoutes.use('/unsubscribe', unsubscribeRoutes);

// Email system status endpoint
emailRoutes.get('/status', authenticateToken, requireTenant, requirePermission('emails.view_status'), requireRole(['Owner', 'Administrator']), async (req: any, res) => {
  try {
    const status = enhancedEmailService.getStatus();
    const healthCheck = await enhancedEmailService.healthCheck();

    res.json({
      status: 'operational',
      timestamp: new Date().toISOString(),
      health: healthCheck,
      details: status
    });
  } catch (error) {
    console.error('[EmailRoutes] Status check failed:', error);
    res.status(500).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Send custom email endpoint (for testing)
emailRoutes.post('/send', authenticateToken, requireTenant, requirePermission('emails.send'), requireRole(['Owner', 'Administrator']), async (req: any, res) => {
  try {
    const {
      to,
      subject,
      html,
      text,
      preferredProvider,
      useQueue,
      metadata,
    } = req.body;
    const tenantId = req.user.tenantId;
    const tenantName = req.user.tenantName || undefined;

    if (!to || !subject || !html) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing required fields: to, subject, html',
        timestamp: new Date().toISOString()
      });
    }

    const result = await enhancedEmailService.sendCustomEmail(
      to,
      subject,
      html,
      {
        text,
        tenantId,
        preferredProvider,
        metadata: {
          source: 'api',
          requestId: req.get('x-request-id') || 'unknown',
          tenantId,
          tenantName,
          ...(metadata || {})
        }
      }
    );

    if (!result.success) throw new Error(result.error || 'Email delivery failed');
    res.json({
      status: 'success',
      result,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('[EmailRoutes] Send email failed:', error);
    res.status(500).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});


// Health check endpoint
emailRoutes.get('/health', async (req, res) => {
  try {
    const health = await enhancedEmailService.healthCheck();
    const isHealthy = health.healthy;

    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'healthy' : 'unhealthy',
      providers: health.providers,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('[EmailRoutes] Health check failed:', error);
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Provider configuration endpoints (for admin use)
emailRoutes.get('/providers', authenticateToken, requireTenant, requirePermission('emails.view_status'), requireRole(['Owner', 'Administrator']), async (req: any, res) => {
  try {
    const status = enhancedEmailService.getStatus();

    res.json({
      providers: status.providers,
      summary: status,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('[EmailRoutes] Provider list failed:', error);
    res.status(500).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});
