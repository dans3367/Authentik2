import { spawn } from 'node:child_process';
import Stripe from 'stripe';

// The CLI opens an outbound connection to Stripe. It never publishes the dev server.
export async function startStripeLocalListener(port: number, signal: AbortSignal) {
  const { STRIPE_SECRET_KEY: key, STRIPE_SANDBOX_ACCOUNT_ID: account } = process.env;
  if (process.env.NODE_ENV !== 'development' || process.env.STRIPE_LOCAL_LISTEN !== 'true') return;
  if (!key?.startsWith('sk_test_') || !account || !process.env.STRIPE_WEBHOOK_SECRET ||
      (await new Stripe(key).accounts.retrieve()).id !== account) {
    throw new Error('Check the Stripe sandbox account and signing secret.');
  }
  if (signal.aborted) return;
  const events = [
    'checkout.session.completed', 'customer.subscription.updated', 'customer.subscription.deleted',
    'invoice.payment_succeeded', 'invoice.payment_failed',
  ];
  const listener = spawn('stripe', [
    'listen', '--events-from', '@self', '--events', events.join(','),
    '--forward-to', 'http://127.0.0.1:' + port + '/api/subscription/webhook',
  ], {
    env: { HOME: process.env.HOME, PATH: process.env.PATH, STRIPE_API_KEY: key },
    // CLI startup output contains the signing secret. The app logs HTTP status itself.
    stdio: 'ignore', signal,
  });
  listener.on('error', () => {
    if (!signal.aborted) console.warn('Could not start local webhooks. Check the Stripe CLI installation.');
  });
  listener.on('exit', () => {
    if (!signal.aborted) console.warn('Stripe CLI stopped. Local subscription events are no longer being forwarded.');
  });
  process.once('exit', () => listener.kill());
}
