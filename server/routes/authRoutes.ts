import { ImageQuotaError } from '../services/imageStorage';
import { Router } from 'express';
import { db } from '../db';
import { betterAuthSession, betterAuthUser, masterEmailDesign, updateProfileSchema } from '@shared/schema';
import { eq, and, not, gt } from 'drizzle-orm';
import { authenticateToken, requireTenant } from '../middleware/auth-middleware';
import { avatarUpload, handleUploadError } from '../middleware/upload';
import { uploadToR2, deleteFromR2, extractR2KeyFromUrl, R2_CONFIG } from '../config/r2';
import { optimizeAvatar } from '../lib/imageOptimizer';
import crypto from 'crypto';
import { invalidateUserSecurity } from '../utils/userSecurityCache';

export const authRoutes = Router();

// Get user's own sessions
authRoutes.get("/user-sessions", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    // Get the actual user ID from the authenticated session
    const userId = req.user.id;
    console.log('📊 [Sessions] Fetching sessions for user:', userId);

    const currentSessionId = req.authSessionId;
    // Only fetch active session metadata.
    const userSessions = await db.query.betterAuthSession.findMany({
      columns: { token: false },
      where: and(eq(betterAuthSession.userId, userId), gt(betterAuthSession.expiresAt, new Date())),
      orderBy: (sessions: any, { desc }: any) => [desc(sessions.createdAt)],
    });
    
    console.log(`[Sessions] Found ${userSessions.length} sessions for user ${userId}`);
    
    // Format sessions for frontend (adapt Better Auth data structure)
    const sessions = userSessions.map((session: any) => {
      // Parse user agent to get device info
      const userAgent = session.userAgent?.startsWith('Admin Impersonation') ? 'Admin Impersonation' : session.userAgent || '';
      const isMobile = /mobile|android|iphone|ipad/i.test(userAgent);
      const isTablet = /tablet|ipad/i.test(userAgent);
      const isDesktop = !isMobile && !isTablet;

      let deviceName = 'Unknown Device';
      if (isMobile) deviceName = 'Mobile Device';
      else if (isTablet) deviceName = 'Tablet Device';
      else if (isDesktop) deviceName = 'Desktop Device';

      // Try to extract browser/OS info from user agent
      if (userAgent.includes('Chrome')) deviceName = 'Chrome on Desktop';
      else if (userAgent.includes('Firefox')) deviceName = 'Firefox on Desktop';
      else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) deviceName = 'Safari on Desktop';
      else if (userAgent.includes('Edge')) deviceName = 'Edge on Desktop';

      return {
        id: session.id,
        deviceId: session.id, // Use session ID as device ID
        deviceName: deviceName,
        ipAddress: session.ipAddress || 'Unknown',
        userAgent: userAgent,
        location: null, // Better Auth doesn't store location data
        isCurrent: session.id === currentSessionId,
        createdAt: session.createdAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
      };
    });

    res.json({ sessions });
  } catch (error) {
    console.error('Get user sessions error:', error);
    res.status(500).json({ message: 'Failed to get sessions' });
  }
});

// Delete a specific session
authRoutes.delete("/user-sessions", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const { sessionId } = req.body;
    // Get the actual user ID from the authenticated session
    const userId = req.user.id;

    if (!sessionId) {
      return res.status(400).json({ message: 'Session ID is required' });
    }

    const currentSessionId = req.authSessionId;
    if (sessionId === currentSessionId) {
      console.log('❌ [Session Delete] Prevented deletion of current session');
      return res.status(400).json({ message: 'Cannot delete current session. Use logout instead.' });
    }

    // Delete the session from Better Auth table (scoped to user for defense-in-depth)
    const deletedSession = await db.delete(betterAuthSession)
      .where(and(
        eq(betterAuthSession.id, sessionId),
        eq(betterAuthSession.userId, userId)
      ))
      .returning({ id: betterAuthSession.id });

    if (!deletedSession.length) return res.status(404).json({ message: 'Session not found' });

    // Invalidate security cache — a session was revoked
    invalidateUserSecurity(userId, 'session_revoked', {
      tenantId: req.user.tenantId,
      performedBy: req.user.id,
      req,
    });

    res.json({
      message: 'Session ended successfully',
      sessionId,
      deleted: true
    });
  } catch (error) {
    console.error('Delete session error:', error);
    res.status(500).json({ message: 'Failed to delete session' });
  }
});

// Log out all other sessions
authRoutes.post("/logout-all", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    // Get the actual user ID from the authenticated session
    const userId = req.user.id;

    const currentSessionId = req.authSessionId;
    if (!currentSessionId) {
      return res.status(400).json({ message: 'Could not identify current session' });
    }

    // Delete all sessions except the current one
    const deletedSessions = await db.delete(betterAuthSession)
      .where(and(
        eq(betterAuthSession.userId, userId),
        not(eq(betterAuthSession.id, currentSessionId))
      ))
      .returning({ id: betterAuthSession.id });

    const deletedCount = deletedSessions.length;

    // Invalidate security cache — all other sessions revoked
    invalidateUserSecurity(userId, 'logout_all', {
      tenantId: req.user.tenantId,
      performedBy: req.user.id,
      req,
    });

    res.json({
      message: `Successfully logged out ${deletedCount} other session${deletedCount !== 1 ? 's' : ''}`,
      sessionsEnded: deletedCount
    });
  } catch (error) {
    console.error('Logout all sessions error:', error);
    res.status(500).json({ message: 'Failed to logout other sessions' });
  }
});

// Update user profile (language, theme, menu preferences)
authRoutes.patch("/profile", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const updateData = req.body;

    // Validate the update data
    const validatedData = updateProfileSchema.partial().parse(updateData);

    const tenantId = req.user.tenantId;

    // Update the user's profile
    const updatedUser = await db.update(betterAuthUser)
      .set({
        ...validatedData,
        ...(validatedData.email && validatedData.email !== req.user.email &&
          { emailVerified: false, emailVerificationToken: null, emailVerificationExpires: null }),
        updatedAt: new Date(),
      })
      .where(and(
        eq(betterAuthUser.id, userId),
        eq(betterAuthUser.tenantId, tenantId)
      ))
      .returning({
        id: betterAuthUser.id, name: betterAuthUser.name, email: betterAuthUser.email,
        firstName: betterAuthUser.firstName, lastName: betterAuthUser.lastName, role: betterAuthUser.role,
        tenantId: betterAuthUser.tenantId, emailVerified: betterAuthUser.emailVerified,
        language: betterAuthUser.language, theme: betterAuthUser.theme, timezone: betterAuthUser.timezone,
        avatarUrl: betterAuthUser.avatarUrl, menuExpanded: betterAuthUser.menuExpanded,
      });

    if (updatedUser.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Invalidate security cache — language or other cached fields may have changed
    invalidateUserSecurity(userId, 'profile_update', {
      tenantId,
      req,
    });

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser[0],
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

// A legacy profile can point at a shared branding image. Only clean up
// objects generated by the avatar uploader for this specific user.
async function removePersonalPhoto(tenantId: string, userId: string, url: string) {
  const key = extractR2KeyFromUrl(url);
  const prefix = key?.startsWith(`avatars/${tenantId}/`) ? `avatars/${tenantId}/${userId}-` : `avatars/${userId}-`;
  if (!key?.startsWith(prefix) || !/^[a-f0-9]{16}\.webp$/.test(key.slice(prefix.length))) return;

  // The company may have adopted an existing avatar as its logo.
  const design = await db.query.masterEmailDesign.findFirst({
    where: eq(masterEmailDesign.tenantId, tenantId),
    columns: { logoUrl: true },
  });
  if (design?.logoUrl && extractR2KeyFromUrl(design.logoUrl) === key) return;
  await deleteFromR2(tenantId, key);
}

// Upload avatar
authRoutes.post("/avatar", authenticateToken, requireTenant, (req: any, res) => {
  avatarUpload(req, res, async (err) => {
    if (err) {
      const errorMessage = handleUploadError(err);
      return res.status(400).json({ success: false, error: errorMessage });
    }

    try {
      const userId = req.user.id;
      const tenantId = req.user.tenantId;
      const file = req.file;

      if (!file) {
        return res.status(400).json({ success: false, error: 'No file uploaded' });
      }

      // Check if R2 is configured
      if (!R2_CONFIG.isConfigured) {
        return res.status(503).json({ 
          success: false, 
          error: 'Avatar upload service is not configured' 
        });
      }

      // Get current user to check for existing avatar
      const currentUser = await db.query.betterAuthUser.findFirst({
        where: and(
          eq(betterAuthUser.id, userId),
          eq(betterAuthUser.tenantId, tenantId)
        )
      });

      // Optimize image using sharp before upload
      let optimized;
      try {
        optimized = await optimizeAvatar(file.buffer);
        const reduction = optimized.originalSize > 0 
          ? `(${Math.round((1 - optimized.optimizedSize / optimized.originalSize) * 100)}% reduction)` 
          : '';
        console.log(`📸 [Avatar] Optimized image: ${optimized.originalSize} -> ${optimized.optimizedSize} bytes ${reduction}`);
      } catch (error) {
        console.error('Image optimization error:', error);
        return res.status(400).json({ success: false, error: 'Failed to process image. Please ensure the file is a valid image.' });
      }

      // Generate unique filename with webp extension (optimized format)
      const uniqueFilename = `${userId}-${crypto.randomBytes(8).toString('hex')}.webp`;
      const key = `avatars/${tenantId}/${uniqueFilename}`;

      // Upload optimized image to R2
      const avatarUrl = await uploadToR2(tenantId, key, optimized.buffer, optimized.mimetype);

      // Update user record with new avatar URL
      const updatedUser = await db.update(betterAuthUser)
        .set({
          avatarUrl,
          updatedAt: new Date(),
        })
        .where(and(
          eq(betterAuthUser.id, userId),
          eq(betterAuthUser.tenantId, tenantId)
        ))
        .returning();

      if (updatedUser.length === 0) {
        return res.status(404).json({ success: false, error: 'User not found' });
      }

      // Delete old avatar after successful update (safe rollback)
      if (currentUser?.avatarUrl) {
        await removePersonalPhoto(tenantId, userId, currentUser.avatarUrl).catch(err => {
          console.warn('Failed to delete old avatar:', err);
        });
      }

      console.log('✅ [Avatar] Successfully uploaded avatar for user:', userId);
      res.json({
        success: true,
        url: avatarUrl,
        message: 'Avatar uploaded successfully'
      });
    } catch (error) {
      if (error instanceof ImageQuotaError) return error.respond(res);
      console.error('Avatar upload error:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to upload avatar' 
      });
    }
  });
});

// Delete avatar
authRoutes.delete("/avatar", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const tenantId = req.user.tenantId;

    // Get current user to check for existing avatar
    const currentUser = await db.query.betterAuthUser.findFirst({
      where: and(
        eq(betterAuthUser.id, userId),
        eq(betterAuthUser.tenantId, tenantId)
      )
    });

    if (!currentUser) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    // Update user record to remove avatar URL
    const updatedUser = await db.update(betterAuthUser)
      .set({
        avatarUrl: null,
        updatedAt: new Date(),
      })
      .where(and(
        eq(betterAuthUser.id, userId),
        eq(betterAuthUser.tenantId, tenantId)
      ))
      .returning();

    if (!updatedUser.length) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    // Delete avatar from R2 if exists
    if (currentUser.avatarUrl) {
      await removePersonalPhoto(tenantId, userId, currentUser.avatarUrl).catch(err => {
        console.warn('Failed to delete avatar from R2:', err);
      });
    }

    console.log('✅ [Avatar] Successfully deleted avatar for user:', userId);
    res.json({
      success: true,
      message: 'Avatar deleted successfully'
    });
  } catch (error) {
    console.error('Avatar deletion error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to delete avatar' 
    });
  }
});
