import '../server/config';
import Stripe from 'stripe';
import { readFileSync, writeFileSync } from 'node:fs';

// Provision only the dedicated Zendwise sandbox. Never seed the login's
// default sandbox or a live account, even if a different key is in .env.
const key = process.env.STRIPE_SECRET_KEY;
const expected = process.env.STRIPE_SANDBOX_ACCOUNT_ID;
if (!key?.startsWith('sk_test_') || !expected?.startsWith('acct_')) {
  throw new Error('Set the Zendwise sandbox secret and STRIPE_SANDBOX_ACCOUNT_ID first.');
}
const stripe = new Stripe(key);
const account = await stripe.accounts.retrieve();
if (account.id !== expected || account.settings?.dashboard?.display_name?.toLowerCase() !== 'zendwise sandbox') {
  throw new Error('The API key must belong to the designated Zendwise sandbox.');
}

let env = readFileSync('.env', 'utf8').trimEnd();
for (const [name, month, year] of [['Free', 0, 0], ['Light', 1000, 9600], ['Basic', 2000, 19200], ['Plus', 4900, 47040], ['Pro', 7900, 75840]] as const) {
  const id = 'zendwise_' + name.toLowerCase();
  const existing = await stripe.products.retrieve(id).catch(error => {
    if (error.code !== 'resource_missing') throw error;
    return null;
  });
  const product = existing || await stripe.products.create({ id, name: 'Zendwise ' + name });
  if (!product.active || product.livemode) throw new Error('Unexpected product: ' + id);
  for (const interval of ['month', 'year'] as const) {
    const amount = interval === 'month' ? month : year;
    const lookup = [id, interval, amount].join('_');
    const [found] = (await stripe.prices.list({ lookup_keys: [lookup] })).data;
    const price = found || await stripe.prices.create({
      product: id, unit_amount: amount, currency: 'usd', recurring: { interval }, lookup_key: lookup,
    }, { idempotencyKey: lookup });
    if (price.product !== id || price.unit_amount !== amount || !price.active || price.livemode ||
        price.currency !== 'usd' || price.recurring?.interval !== interval) throw new Error('Price mismatch: ' + lookup);
    const variable = 'STRIPE_TEST_' + name.toUpperCase() + '_' + interval.toUpperCase() + 'LY_PRICE_ID';
    const line = variable + '=' + price.id;
    const pattern = new RegExp('^' + variable + '=.*$', 'm');
    env = pattern.test(env) ? env.replace(pattern, line) : env + '\n' + line;
    console.log(name, interval, price.id, amount / 100, 'USD');
  }
}
writeFileSync('.env', env + '\n', { mode: 0o600 });
