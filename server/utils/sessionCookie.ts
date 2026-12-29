import { createHmac } from 'crypto';
import type { Response } from 'express';
import { getCookies } from 'better-auth/cookies';
import { auth, getAuthSecret } from '../auth';

const { sessionToken, dontRememberToken } = getCookies(auth.options);
export const SESSION_COOKIE_NAME = sessionToken.name;
export const SESSION_LIFETIME_MS = sessionToken.attributes.maxAge! * 1000;

/**
 * Compute Better Auth's signed-cookie value for a session token.
 *
 * Result format: `${token}.${base64(HMAC-SHA256(secret, token))}`
 *
 * NOTE: Better Auth's `signCookieValue` additionally URL-encodes the
 * final string before placing it in the Set-Cookie header. Express's
 * `res.cookie(name, value)` already URL-encodes the value via its
 * default `encode` option, so callers using `setSessionCookie` below
 * MUST NOT pre-encode. Direct `res.cookie` callers similarly do not
 * need to encode.
 */
export function signSessionToken(rawToken: string): string {
  const signature = createHmac('sha256', getAuthSecret())
    .update(rawToken)
    .digest('base64');
  return `${rawToken}.${signature}`;
}

export interface SetSessionCookieOptions {
  /**
   * When false the cookie is session-only (no `Max-Age` / `Expires`) so the
   * browser drops it on close. When true the cookie persists for 7 days,
   * mirroring the server-side session row's expiry. Ignored when an
   * explicit `maxAgeMs` is provided.
   */
  rememberMe?: boolean;
  /**
   * Explicit Max-Age in milliseconds. Overrides `rememberMe`. Use this for
   * special-case session windows (e.g. 1-hour impersonation cookies).
   */
  maxAgeMs?: number;
}

/**
 * Convenience wrapper: signs `rawToken` and sets the standard Better-Auth
 * session cookie with the same attributes Better Auth itself uses
 * (HttpOnly, SameSite=Lax, Secure-when-appropriate, Path=/).
 */
export function setSessionCookie(
  res: Response,
  rawToken: string,
  { rememberMe = false, maxAgeMs }: SetSessionCookieOptions = {},
): void {
  // Express expects milliseconds, while Better Auth stores seconds.
  const options = {
    httpOnly: true,
    secure: sessionToken.attributes.secure,
    sameSite: 'lax' as const,
    path: '/',
  };
  const maxAge = maxAgeMs ?? (rememberMe ? SESSION_LIFETIME_MS : undefined);
  res.cookie(SESSION_COOKIE_NAME, signSessionToken(rawToken), { ...options, maxAge });

  // Otherwise /get-session can turn a browser-only login into a persistent one.
  if (rememberMe) {
    res.clearCookie(dontRememberToken.name, options);
  } else {
    res.cookie(dontRememberToken.name, signSessionToken('true'), options);
  }
}
