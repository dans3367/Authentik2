/**
 * Cloudflare Turnstile verification utility
 *
 * Verifies CAPTCHA tokens with Cloudflare's siteverify endpoint.
 */

interface TurnstileVerifyResponse {
  success: boolean;
  'error-codes'?: string[];
  challenge_ts?: string;
  hostname?: string;
  action?: string;
}

// Keep transport failures distinct from a rejected token.
export async function requestTurnstileVerification(
  secret: string,
  token: string,
  remoteIp?: string
): Promise<TurnstileVerifyResponse | null> {
  try {
    const body: Record<string, string> = { secret, response: token };
    if (remoteIp) body.remoteip = remoteIp;

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body).toString(),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return { success: false, 'error-codes': ['internal-error'] };
    const data: TurnstileVerifyResponse = await res.json();

    if (!data.success) {
      console.warn('[Turnstile] Verification failed:', data['error-codes']);
    }

    return data;
  } catch (error) {
    console.error('[Turnstile] Verification request failed:', error);
    return null;
  }
}

// Existing public forms use best-effort verification during outages.
export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string
): Promise<{ success: boolean; errorCodes?: string[] }> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { success: true };
  const data = await requestTurnstileVerification(secret, token, remoteIp);
  if (!data) return { success: true };
  return { success: data.success === true, errorCodes: data['error-codes'] };
}
