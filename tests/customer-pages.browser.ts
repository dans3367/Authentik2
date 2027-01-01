// node --import tsx --test tests/customer-pages.browser.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import express from 'express';
import { chromium } from 'playwright';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { getTableColumns, getTableName } from 'drizzle-orm';
import * as schema from '../shared/schema';
import { generateReactionToken } from '../shared/newsletterReactionHtml';

test('customer links keep the sender header and Zipp footer across responses', async t => {
  process.env.DATABASE_URL = 'postgres://nobody@127.0.0.1:1/none';
  process.env.BETTER_AUTH_SECRET = 'isolated-customer-response-browser-test';
  process.env.NEWSLETTER_REACTION_TOKEN_SECRET = 'local-reaction-test';
  delete process.env.REDIS_URL;
  delete process.env.CONVEX_TRACKING_SECRET;
  const { db } = await import('../server/db');
  const { default: appointments } = await import('../server/routes/appointmentConfirmationRoutes');
  const { newsletterReactionRoutes } = await import('../server/routes/newsletterReactionRoutes');
  const { unsubscribeRoutes } = await import('../server/routes/email/unsubscribe');
  const memory = new PGlite();
  t.after(() => memory.close());
  const local = drizzle(memory, { schema });
  for (const table of [schema.appointments, schema.emailContacts, schema.companies, schema.masterEmailDesign,
    schema.newsletters, schema.newsletterReactions, schema.unsubscribeTokens, schema.emailActivity]) {
    const columns = Object.values(getTableColumns(table)).map(c =>
      `"${c.name}" ${c.getSQLType()}${c.name === 'id' ? ' PRIMARY KEY DEFAULT gen_random_uuid()::text' : ''}`);
    await memory.exec(`CREATE TABLE "${getTableName(table)}" (${columns.join(', ')})`);
  }
  for (const method of ['select', 'insert', 'update', 'transaction'] as const) (db as any)[method] = local[method].bind(local);
  (db as any).query = local.query;
  const tenantId = 'shop';
  await local.insert(schema.masterEmailDesign).values({ tenantId, companyName: 'Fern & Pine', primaryColor: '#167367' });
  await local.insert(schema.emailContacts).values({
    tenantId, id: 'contact', firstName: 'Jane', email: 'jane@example.test', status: 'active',
    prefMarketing: true, prefBirthdays: true, prefNewsletters: true, prefCustomerEngagement: true, prefSurveysForms: true,
  });
  await local.insert(schema.unsubscribeTokens).values({ tenantId, contactId: 'contact', token: 'link' });
  await local.insert(schema.appointments).values({
    tenantId, id: 'visit', customerId: 'contact', userId: 'user', title: 'Design consultation', location: 'Studio A',
    appointmentDate: new Date(Date.now() + 86400000), confirmationToken: 'link', duration: 30, status: 'scheduled',
  });
  await local.insert(schema.newsletters).values({ tenantId, id: 'news', title: 'News', subject: 'News', reactionsEnabled: true });

  const app = express();
  app.use(express.json(), express.urlencoded({ extended: false }));
  app.use('/fonts', express.static('client/public/fonts'));
  app.use('/api/email/unsubscribe', unsubscribeRoutes);
  app.use('/api/appointments', appointments);
  app.use('/api/newsletter-reactions', newsletterReactionRoutes);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, baseURL: `http://127.0.0.1:${address.port}` });
  page.setDefaultTimeout(5000);
  const check = async (heading: RegExp, branded = true) => {
    await page.getByRole('heading', { name: heading }).waitFor();
    assert.deepEqual(await page.locator('header .email-hero-title').allTextContents(), branded ? ['Fern & Pine'] : []);
    assert.equal(await page.locator('footer svg[aria-label=ZIPP]').count(), 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  await page.goto('/api/email/unsubscribe?token=link&type=birthdays');
  await check(/Email preferences/);
  await page.getByRole('switch', { name: 'Birthdays' }).uncheck();
  await page.getByText('Save preferences').click();
  await page.getByRole('status').waitFor();
  await check(/Email preferences/);
  assert.equal(await page.getByRole('switch', { name: 'Birthdays' }).isChecked(), false);

  const url = '/api/appointments/visit/';
  await page.goto(url + 'confirm?token=wrong');
  await check(/not found/, false);
  await page.goto(url + 'confirm?token=link');
  await check(/Appointment confirmed/);
  const share = page.getByRole('link', { name: 'View appointment & QR code' });
  const viewPath = await share.getAttribute('href');
  assert.match(viewPath!, /^\/book\/view\/visit#[\w-]{43}$/);
  await page.reload();
  await check(/Already confirmed/);
  assert.equal(await share.getAttribute('href'), viewPath);
  await local.update(schema.appointments).set({ confirmationReceivedAt: new Date(Date.now() - 6 * 60_000) });
  await page.reload();
  await check(/Change Window Expired/);
  assert.equal(await share.getAttribute('href'), viewPath);
  await local.update(schema.appointments).set({ confirmationReceivedAt: new Date() });
  await page.goto(url + 'decline?token=link');
  await check(/Cancel appointment/);
  assert.equal((await local.select().from(schema.appointments))[0].status, 'confirmed');
  await page.locator('#reason').fill('Schedule conflict');
  await page.getByRole('button', { name: 'Confirm cancellation' }).click();
  await check(/Appointment cancelled/);
  assert.equal((await local.select().from(schema.appointments))[0].declineReason, 'Schedule conflict');
  await page.reload();
  await check(/Already cancelled/);
  await local.update(schema.appointments).set({ appointmentDate: new Date(0) });
  assert.equal((await page.goto(url + 'confirm?token=link'))?.status(), 403);
  await check(/Appointment Has Passed/);
  assert.equal(await share.count(), 0);

  await page.setViewportSize({ width: 1024, height: 780 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const token = generateReactionToken('contact', 'news');
  await page.goto(`/api/newsletter-reactions/react?token=${token}&type=love_it&nid=news`);
  await check(/Thank you for your feedback/);
  await page.reload();
  await page.getByText(/previous reaction/).waitFor();
  await check(/Thank you for your feedback/);
  const legacy = await page.request.post('/api/newsletter-reactions/confirm', {
    data: { token, type: 'liked_it', nid: 'news' },
  });
  assert.equal(legacy.status(), 200);
  assert.match(await legacy.text(), /Liked it/);
  await page.goto('/api/newsletter-reactions/react?token=wrong&type=love_it&nid=news');
  await check(/Unable to record/, false);
});
