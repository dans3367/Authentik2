import { hashPassword } from 'better-auth/crypto';
import { and, eq, gt, ne, inArray } from 'drizzle-orm';
import { betterAuthAccount, betterAuthSession, betterAuthUser, betterAuthVerification,
  refreshTokens, temp2faSessions } from '@shared/schema';
import { db } from '../db';
import { verifiedSessionKey } from './loginSession';

type Authorization =
  | { kind: 'profile'; sessionId: string; previousHash: string }
  | { kind: 'reset'; verificationId: string }
  | { kind: 'admin'; role: string };

// Hash outside the transaction, then recheck the proof under the user lock.
// Updating the credential, consuming reset links and revoking sessions must
// either all commit or all roll back.
export async function replacePassword(
  user: Pick<typeof betterAuthUser.$inferSelect, 'id' | 'tenantId' | 'email'>,
  password: string,
  proof: Authorization,
) {
  const hash = await hashPassword(password);
  return db.transaction(async tx => {
    const [member] = await tx.select({ id: betterAuthUser.id }).from(betterAuthUser)
      .where(and(eq(betterAuthUser.id, user.id), eq(betterAuthUser.tenantId, user.tenantId),
        eq(betterAuthUser.email, user.email),
        proof.kind === 'admin' ? eq(betterAuthUser.role, proof.role) : eq(betterAuthUser.isActive, true)))
      .for('update');
    if (!member) return false;
    const now = new Date();
    const identifier = `password-reset:${user.id}`;
    if (proof.kind === 'reset') {
      const [claimed] = await tx.delete(betterAuthVerification).where(and(
        eq(betterAuthVerification.id, proof.verificationId),
        eq(betterAuthVerification.identifier, identifier), gt(betterAuthVerification.expiresAt, now),
      )).returning({ id: betterAuthVerification.id });
      if (!claimed) return false;
    }

    const changed = await tx.update(betterAuthAccount).set({ password: hash, updatedAt: now })
      .where(and(eq(betterAuthAccount.userId, user.id), eq(betterAuthAccount.providerId, 'credential'),
        proof.kind === 'profile' ? eq(betterAuthAccount.password, proof.previousHash) : undefined))
      .returning({ id: betterAuthAccount.id });
    if (!changed.length && proof.kind === 'profile') return false;
    if (changed.length !== 1) throw new Error('Expected one Better Auth credential account');

    await tx.update(betterAuthUser).set({ tokenValidAfter: now, updatedAt: now }).where(eq(betterAuthUser.id, user.id));
    await tx.delete(betterAuthVerification).where(inArray(betterAuthVerification.identifier,
      [identifier, `totp-setup:${user.id}`]));
    await tx.delete(betterAuthSession).where(and(eq(betterAuthSession.userId, user.id),
      proof.kind === 'profile' ? ne(betterAuthSession.id, proof.sessionId) : undefined));
    await tx.delete(temp2faSessions).where(and(eq(temp2faSessions.userId, user.id),
      proof.kind === 'profile' ? ne(temp2faSessions.sessionToken, verifiedSessionKey(proof.sessionId)) : undefined));
    await tx.delete(refreshTokens).where(eq(refreshTokens.userId, user.id));
    return true;
  });
}
