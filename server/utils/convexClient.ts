// Server-only access to the restricted tracking HTTP action. Never send the
// service credential to a browser or give the application a deployment key.
import { getFunctionName, type FunctionArgs, type FunctionReference, type FunctionReturnType } from 'convex/server';
import { internal } from '../../convex/_generated/api';

export function getConvexClient() {
  return connect('/tracking', process.env.CONVEX_TRACKING_SECRET);
}

export function getArchiveClient() {
  const key = process.env.CONVEX_ARCHIVE_SECRET;
  if (key === process.env.CONVEX_TRACKING_SECRET) return null;
  return connect('/tracking-archive', key);
}

function connect(path: string, key?: string) {
  const url = process.env.CONVEX_SITE_URL || process.env.CONVEX_URL?.replace(/\.convex\.cloud\/?$/, '.convex.site');
  if (!url || !key || key.length < 32) return null;
  if (!URL.canParse(url)) return null;
  const endpoint = new URL(path, url);
  if (endpoint.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(endpoint.hostname)) return null;

  async function call<F extends FunctionReference<'query' | 'mutation' | 'action', 'internal'>>(
    fn: F, args: FunctionArgs<F>,
  ): Promise<FunctionReturnType<F>> {
    const name = getFunctionName(fn);
    // Retry only idempotent tracking writes. A transport failure must never retry email delivery.
    const retries = ['emailTracking:trackEmailBatch', 'emailTracking:initEmailCampaign',
      'emailTracking:completeEmailCampaign'].includes(name) ? 2 : 0;
    const body = JSON.stringify({ name, args });
    for (let attempt = 0; ; attempt++) {
      let response: Response | undefined;
      try {
        response = await fetch(endpoint, {
          method: 'POST', redirect: 'error',
          headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
          body, signal: AbortSignal.timeout(retries ? 5000 : 15000),
        });
        if (!response.ok) throw new Error('Tracking service returned ' + response.status);
        return await response.json();
      } catch (error) {
        if (attempt >= retries || (response && response.status < 500 && response.status !== 429)) throw error;
        await new Promise(resolve => setTimeout(resolve, 200 * 2 ** attempt + Math.random() * 100));
      }
    }
  }
  return { query: call, mutation: call, action: call };
}

export { internal };
