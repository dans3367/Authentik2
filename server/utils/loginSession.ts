import { randomUUID, randomBytes } from 'node:crypto';
import type { Request } from 'express';
import { and, eq, gt, lt } from 'drizzle-orm';
import { betterAuthSession, betterAuthUser, temp2faSessions } from '@shared/schema';
import { db } from '../db';
import { SESSION_LIFETIME_MS } from './sessionCookie';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Member = Pick<typeof betterAuthUser.$inferSelect, 'id' | 'tenantId'>;
export const MAX_2FA_ATTEMPTS_PER_TEMP_SESSION = 5;

// A completed challenge is keyed by the verified session ID. Never store a
// signed browser cookie as the proof of a successful second factor.
export function verifiedSessionKey(sessionId: string) {
  return 'verified:' + sessionId;
}

export async function recordSecondFactor(tx: Transaction, user: Member, sessionId: string) {
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + 24 * 60 * 60 * 1000);
  await tx.insert(temp2faSessions).values({
    sessionToken: verifiedSessionKey(sessionId),
    userId: user.id, tenantId: user.tenantId, verified: true, createdAt, expiresAt,
  }).onConflictDoUpdate({
    target: temp2faSessions.sessionToken,
    set: { createdAt, expiresAt },
  });
}

// Called only after verifying the password or a bound TOTP challenge.
// Serialize with password resets and changes to the user's security settings.
export async function completeLogin(req: Request, user: typeof betterAuthUser.$inferSelect,
  challengeId?: string) {
  return db.transaction(async tx => {
    const [current] = await tx.select().from(betterAuthUser).where(and(
      eq(betterAuthUser.id, user.id), eq(betterAuthUser.tenantId, user.tenantId),
      eq(betterAuthUser.isActive, true),
    )).for('update');
    if (!current || current.email !== user.email || current.tokenValidAfter?.getTime() !== user.tokenValidAfter?.getTime() ||
        Boolean(current.twoFactorEnabled) !== Boolean(challengeId) ||
        current.twoFactorSecret !== user.twoFactorSecret) return null;

    const now = new Date();
    if (challengeId) {
      const [claimed] = await tx.delete(temp2faSessions).where(and(
        eq(temp2faSessions.id, challengeId), eq(temp2faSessions.userId, user.id),
        eq(temp2faSessions.tenantId, user.tenantId), eq(temp2faSessions.verified, false),
        lt(temp2faSessions.attemptCount, MAX_2FA_ATTEMPTS_PER_TEMP_SESSION),
        gt(temp2faSessions.expiresAt, now),
      )).returning({ id: temp2faSessions.id });
      if (!claimed) return null;
    }

    const id = randomUUID();
    const token = randomBytes(32).toString('base64url');
    await tx.insert(betterAuthSession).values({
      id, userId: user.id, token, expiresAt: new Date(now.getTime() + SESSION_LIFETIME_MS),
      ipAddress: req.ip || req.socket.remoteAddress, userAgent: req.get('User-Agent'),
      createdAt: now, updatedAt: now,
    });
    if (challengeId) await recordSecondFactor(tx, user, id);
    await tx.update(betterAuthUser).set({ lastLoginAt: now, updatedAt: now })
      .where(eq(betterAuthUser.id, user.id));
    return token;
  });
}
