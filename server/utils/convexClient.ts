// Server-only access to the restricted tracking HTTP action. Never send the
// service credential to a browser or give the application a deployment key.
import { getFunctionName, type FunctionArgs, type FunctionReference, type FunctionReturnType } from 'convex/server';
import { internal } from '../../convex/_generated/api';

export function getConvexClient() {
  const url = process.env.CONVEX_SITE_URL || process.env.CONVEX_URL?.replace(/\.convex\.cloud\/?$/, '.convex.site');
  const key = process.env.CONVEX_TRACKING_SECRET;
  if (!url || !key || key.length < 32) return null;
  const endpoint = new URL('/tracking', url);
  if (endpoint.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(endpoint.hostname)) return null;

  async function call<F extends FunctionReference<'query' | 'mutation' | 'action', 'internal'>>(
    fn: F, args: FunctionArgs<F>,
  ): Promise<FunctionReturnType<F>> {
    const response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: getFunctionName(fn), args }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error('Tracking service returned ' + response.status);
    return response.json();
  }
  return { query: call, mutation: call, action: call };
}

export { internal };
