import { Router } from 'express';
import { symmetricEncrypt, symmetricDecrypt } from 'better-auth/crypto';
import { getAuthSecret } from '../auth';
import { authenticateToken, requireTenant, requirePermission } from '../middleware/auth-middleware';
import { db } from '../db';
import { recordSecondFactor } from '../utils/loginSession';
import { twoFactorRateLimiter } from '../middleware/security';
import { betterAuthUser, betterAuthSession, betterAuthVerification, temp2faSessions } from '@shared/schema';
import { eq, and, ne, sql, gt, exists } from 'drizzle-orm';
import { authenticator } from 'otplib';
import * as qrcode from 'qrcode';
import { invalidateUserSecurity } from '../utils/userSecurityCache';

export const twoFactorRoutes = Router();

// Bind enrollment to the initiating session. The verification table lets a
// different worker handle the confirmation without accepting a client secret.
const setupKey = (sessionId: string) => `totp-setup:${sessionId}`;

// Helper function to get user from betterAuthUser table
export async function getUser(userId: string, tenantId: string) {
  const user = await db.query.betterAuthUser.findFirst({
    where: and(
      eq(betterAuthUser.id, userId),
      eq(betterAuthUser.tenantId, tenantId)
    )
  });

  if (!user) {
    throw new Error('User not found in betterAuthUser table');
  }

  return user;
}

// Setup 2FA - Generate secret and QR code
twoFactorRoutes.post('/setup', authenticateToken, requireTenant, requirePermission('settings.manage_2fa'), async (req: any, res) => {
  try {
    const userId = req.user.id;
    const tenantId = req.user.tenantId;

    // Get or create user using helper function
    let user;
    try {
      user = await getUser(userId, tenantId);
    } catch (error) {
      console.error('Error getting or creating user:', error);
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if 2FA is already enabled
    if (user.twoFactorEnabled) {
      return res.status(400).json({ message: '2FA is already enabled' });
    }

    // Generate TOTP secret
    const secret = authenticator.generateSecret();
    const otpauth = authenticator.keyuri(user.email, 'Authentik', secret);

    // Generate QR code
    const qrCodeDataURL = await qrcode.toDataURL(otpauth);

    // Store secret server-side until user verifies and enables 2FA
    const now = new Date();
    const setup = {
      id: setupKey(req.authSessionId), identifier: `totp-setup:${userId}`,
      value: await symmetricEncrypt({ key: getAuthSecret(), data: secret }),
      expiresAt: new Date(now.getTime() + 10 * 60 * 1000), createdAt: now, updatedAt: now,
    };
    await db.insert(betterAuthVerification).values(setup)
      .onConflictDoUpdate({ target: betterAuthVerification.id, set: setup });

    res.set('Cache-Control', 'no-store');
    res.json({
      qrCode: qrCodeDataURL,
      otpauth,
    });
  } catch (error) {
    console.error('2FA setup error:', error);
    res.status(500).json({ message: 'Failed to setup 2FA' });
  }
});

// Enable 2FA - Verify token and enable
twoFactorRoutes.post('/enable', authenticateToken, twoFactorRateLimiter, requireTenant, requirePermission('settings.manage_2fa'), async (req: any, res) => {
  try {
    const userId = req.user.id;
    const tenantId = req.user.tenantId;
    const { token } = req.body;

    if (typeof token !== 'string' || !token) {
      return res.status(400).json({ message: 'Verification token is required' });
    }

    // Retrieve the pending secret from server-side storage (NOT from client)
    const setup = await db.query.betterAuthVerification.findFirst({
      where: and(eq(betterAuthVerification.id, setupKey(req.authSessionId)),
        eq(betterAuthVerification.identifier, `totp-setup:${userId}`),
        gt(betterAuthVerification.expiresAt, new Date())),
    });
    if (!setup) {
      return res.status(400).json({ message: '2FA setup has expired or was not initiated. Please start setup again.' });
    }

    // Get or create user using helper function
    let user;
    try {
      user = await getUser(userId, tenantId);
    } catch (error) {
      console.error('Error getting or creating user:', error);
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if 2FA is already enabled
    if (user.twoFactorEnabled) {
      return res.status(400).json({ message: '2FA is already enabled' });
    }

    // Verify the token with the server-stored secret
    const secret = await symmetricDecrypt({ key: getAuthSecret(), data: setup.value });
    const isValid = authenticator.verify({ token, secret });

    if (!isValid) {
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    const enabled = await db.transaction(async tx => {
      const [updated] = await tx.update(betterAuthUser)
        .set({ twoFactorEnabled: true, twoFactorSecret: secret, updatedAt: new Date() })
        .where(and(eq(betterAuthUser.id, user.id), eq(betterAuthUser.tenantId, tenantId),
          sql`${betterAuthUser.twoFactorEnabled} is not true`,
          exists(tx.select({ id: betterAuthVerification.id }).from(betterAuthVerification)
            .where(and(eq(betterAuthVerification.id, setup.id), eq(betterAuthVerification.value, setup.value),
              gt(betterAuthVerification.expiresAt, new Date()))))))
        .returning({ id: betterAuthUser.id });
      if (!updated) return false;
      await tx.delete(betterAuthVerification).where(eq(betterAuthVerification.identifier, setup.identifier));
      await tx.delete(betterAuthSession).where(and(eq(betterAuthSession.userId, user.id),
        ne(betterAuthSession.id, req.authSessionId)));
      await tx.delete(temp2faSessions).where(eq(temp2faSessions.userId, user.id));
      await recordSecondFactor(tx, user, req.authSessionId);
      return true;
    });
    if (!enabled) return res.status(409).json({ message: '2FA settings changed. Reload and try again.' });

    // Invalidate security cache after 2FA change
    invalidateUserSecurity(userId, '2fa_change', {
      tenantId,
      req,
    });

    res.json({ message: '2FA enabled successfully' });
  } catch (error) {
    console.error('2FA enable failed');
    res.status(500).json({ message: 'Failed to enable 2FA' });
  }
});

// Disable 2FA - Require current token for verification
twoFactorRoutes.post('/disable', authenticateToken, twoFactorRateLimiter, requireTenant, requirePermission('settings.manage_2fa'), async (req: any, res) => {
  try {
    const userId = req.user.id;
    const tenantId = req.user.tenantId;
    const { token } = req.body;

    if (typeof token !== 'string' || !token) {
      return res.status(400).json({ message: 'Verification token is required' });
    }

    // Get or create user using helper function
    let user;
    try {
      user = await getUser(userId, tenantId);
    } catch (error) {
      console.error('Error getting or creating user:', error);
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if 2FA is enabled
    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      return res.status(400).json({ message: '2FA is not enabled' });
    }

    // Verify the token
    const isValid = authenticator.verify({
      token,
      secret: user.twoFactorSecret
    });

    if (!isValid) {
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    const disabled = await db.transaction(async tx => {
      const [updated] = await tx.update(betterAuthUser)
        .set({ twoFactorEnabled: false, twoFactorSecret: null, updatedAt: new Date() })
        .where(and(eq(betterAuthUser.id, userId), eq(betterAuthUser.tenantId, tenantId),
          eq(betterAuthUser.twoFactorSecret, user.twoFactorSecret!)))
        .returning({ id: betterAuthUser.id });
      if (!updated) return false;
      await tx.delete(temp2faSessions).where(eq(temp2faSessions.userId, userId));
      return true;
    });
    if (!disabled) return res.status(409).json({ message: '2FA settings changed. Reload and try again.' });

    // Invalidate security cache after 2FA change
    invalidateUserSecurity(userId, '2fa_change', {
      tenantId,
      req,
    });

    res.json({ message: '2FA disabled successfully' });
  } catch (error) {
    console.error('2FA disable error:', error);
    res.status(500).json({ message: 'Failed to disable 2FA' });
  }
});

// Verify 2FA token (for login or other verification)
twoFactorRoutes.post('/verify', authenticateToken, twoFactorRateLimiter, requireTenant, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const tenantId = req.user.tenantId;
    const { token } = req.body;

    if (typeof token !== 'string' || !token) {
      return res.status(400).json({ message: 'Verification token is required' });
    }

    // Get or create user using helper function
    let user;
    try {
      user = await getUser(userId, tenantId);
    } catch (error) {
      console.error('Error getting or creating user:', error);
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if 2FA is enabled
    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      return res.status(400).json({ message: '2FA is not enabled for this user' });
    }

    // Verify the token
    const isValid = authenticator.verify({
      token,
      secret: user.twoFactorSecret
    });

    if (!isValid) {
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    res.json({ message: '2FA verification successful', valid: true });
  } catch (error) {
    console.error('2FA verify error:', error);
    res.status(500).json({ message: 'Failed to verify 2FA token' });
  }
});

// Get 2FA status
twoFactorRoutes.get('/status', authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const tenantId = req.user.tenantId;

    console.log(`🔍 [2FA Status] Checking for user ID: ${userId}, tenant: ${tenantId}`);

    // Get or create user using helper function
    let user;
    try {
      user = await getUser(userId, tenantId);
      console.log(`✅ [2FA Status] User found/created: ${user.email}, 2FA enabled: ${user.twoFactorEnabled}, has secret: ${!!user.twoFactorSecret}`);
    } catch (error) {
      console.error('❌ [2FA Status] Error getting or creating user:', error);
      return res.status(404).json({ message: 'User not found' });
    }

    const result = {
      enabled: user.twoFactorEnabled || false,
      hasSecret: !!user.twoFactorSecret,
    };

    res.json(result);
  } catch (error) {
    console.error('❌ [2FA Status] Error:', error);
    res.status(500).json({ message: 'Failed to get 2FA status' });
  }
});
