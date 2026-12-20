import jwt from 'jsonwebtoken';

// Signup, resend and email changes must issue the same purpose-bound link.
// Better Auth's built-in signup token does not carry the app's purpose claim.
export function issueEmailVerification(email: string, secret: string) {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + 24 * 60 * 60;
  return {
    token: jwt.sign({ email: email.trim().toLowerCase(), purpose: 'email-verification', iat: now, exp },
      secret, { algorithm: 'HS256' }),
    expiresAt: new Date(exp * 1000),
  };
}

export function readVerificationEmail(token: string, secret: string) {
  const claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
  if (typeof claims === 'string' || claims.purpose !== 'email-verification' ||
      typeof claims.email !== 'string' || !claims.email || typeof claims.exp !== 'number') {
    throw new Error('Invalid email verification token');
  }
  return claims.email;
}
