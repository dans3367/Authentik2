import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { eq, getTableColumns, getTableName } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import express from 'express';
import { load } from 'cheerio';

process.env.DATABASE_URL = 'postgres://nobody@127.0.0.1:1/none';
const schema = await import('../shared/schema');
const { emailContacts, unsubscribeTokens, emailActivity, bouncedEmails, newsletters } = schema;
const { db } = await import('../server/db');
const { unsubscribeRoutes } = await import('../server/routes/email/unsubscribe');
const { campaignRecipients } = await import('../server/services/campaignRecipients');
const memory = new PGlite();
const local = drizzle(memory, { schema });
const tables = [emailContacts, unsubscribeTokens, emailActivity, bouncedEmails, newsletters, schema.companies, schema.masterEmailDesign];
const app = express();
app.use(express.json(), express.urlencoded({ extended: false }));
app.use('/api/email/unsubscribe', unsubscribeRoutes);
let server: ReturnType<typeof app.listen>;
let url: string;

before(async () => {
  for (const table of tables) {
    const columns = Object.values(getTableColumns(table)).filter(c => c.name !== 'pref_birthdays').map(c =>
      `"${c.name}" ${c.getSQLType()}${c.name === 'id' ? ' PRIMARY KEY DEFAULT gen_random_uuid()::text' : ''}`);
    await memory.exec(`CREATE TABLE "${getTableName(table)}" (${columns.join(', ')})`);
  }
  await memory.exec(await readFile(new URL('../migrations/067_birthday_email_preference.sql', import.meta.url), 'utf8'));
  for (const method of ['select', 'insert', 'transaction'] as const) (db as any)[method] = local[method].bind(local);
  (db as any).query = local.query;
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  url = `http://127.0.0.1:${address.port}/api/email/unsubscribe`;
});
after(async () => { server?.close(); await memory.close(); });

const recipient = { id: 'contact', email: 'recipient@example.test' };
beforeEach(async () => {
  for (const table of tables) await local.delete(table);
  await local.insert(schema.masterEmailDesign).values([
    { tenantId: 'other', companyName: 'Other studio' },
    { tenantId: 'shop', companyName: 'Fern & Pine', headerText: 'News from the studio' },
  ]);
  await local.insert(emailContacts).values({
    ...recipient, tenantId: 'shop', status: 'active', prefMarketing: true, prefCustomerEngagement: true,
    prefNewsletters: true, prefSurveysForms: true, prefTransactional: true, birthdayEmailEnabled: true,
  });
  await local.insert(unsubscribeTokens).values({ tenantId: 'shop', contactId: recipient.id, token: 'link' });
});
const current = async () => (await local.select().from(emailContacts))[0];
const page = async () => load(await (await fetch(url + '?token=link&type=birthdays')).text());
const save = (preferences: object, token = 'link') => fetch(url + '/preferences', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, preferences }),
});

test('opening a link changes nothing, and a form edit preserves a concurrent opt-out', async () => {
  const $ = await page();
  assert.equal($('header .email-hero-title').text(), 'Fern & Pine');
  assert.equal($('header .email-hero-copy').text(), 'News from the studio');
  assert.equal($('footer svg[aria-label=ZIPP]').length, 1);
  assert.equal($('input:checked').length, 5);
  assert.match($('label:has(small)').text(), /Birthdays/);
  assert.doesNotMatch($('body').text(), /recipient@example/);
  assert.equal((await local.select().from(emailActivity)).length, 0);
  assert.ok((await save({ marketing: false })).ok);
  $('input[name=birthdays]').removeAttr('checked');
  const body = new URLSearchParams($('form').serialize());
  body.set('action', 'save');
  const response = await fetch(new URL($('form').attr('action')!, url), { method: 'POST', body });
  assert.equal(response.status, 200);
  const saved = load(await response.text());
  assert.match(saved('[role=status]').text(), /have been saved/);
  assert.equal(saved('header .email-hero-title').text(), 'Fern & Pine');
  assert.equal(saved('footer svg[aria-label=ZIPP]').length, 1);
  const contact = await current();
  assert.equal(contact.status, 'active');
  assert.equal(contact.prefMarketing, false);
  assert.ok(contact.birthdayUnsubscribedAt);
  assert.equal(contact.prefCustomerEngagement, true);
  assert.equal(contact.birthdayEmailEnabled, true);
  const reopened = await page();
  assert.deepEqual(reopened('input:checked').map((_, el) => el.attribs.name).get(), ['newsletters', 'customerEngagement', 'surveysForms']);
});

test('one click stops all optional mail, then opting back in restores only selected categories', async () => {
  assert.equal((await fetch(url + '?token=link&type=marketing', { method: 'POST' })).status, 204);
  assert.equal((await current()).status, 'unsubscribed');
  assert.equal((await current()).prefTransactional, true);
  assert.equal((await page())('input:checked').length, 0);
  assert.ok((await save({ birthdays: true })).ok);
  const contact = await current();
  assert.equal(contact.status, 'active');
  assert.equal(contact.birthdayUnsubscribedAt, null);
  assert.equal(contact.prefCustomerEngagement, false);
  assert.equal(contact.prefNewsletters, false);
  assert.equal(contact.prefMarketing, false);
  assert.equal(contact.prefSurveysForms, false);
  await save({ birthdays: false });
  assert.equal((await current()).status, 'unsubscribed');
});

test('legacy engagement and birthday opt-outs survive unrelated changes', async () => {
  await local.update(emailContacts).set({ prefCustomerEngagement: false });
  assert.ok((await save({ customerEngagement: true })).ok);
  assert.equal((await current()).prefBirthdays, false);
  const oldDate = new Date('2025-01-02');
  await local.update(emailContacts).set({ prefBirthdays: null, birthdayUnsubscribedAt: oldDate });
  await save({ newsletters: false });
  assert.deepEqual((await current()).birthdayUnsubscribedAt, oldDate);
});

test('invalid input and cross-tenant tokens cannot edit contacts or lift delivery blocks', async () => {
  await local.insert(unsubscribeTokens).values({ tenantId: 'other', contactId: recipient.id, token: 'other' });
  const invalid = load(await (await fetch(url + '?token=other')).text());
  assert.equal(invalid('header, form').length, 0);
  assert.equal(invalid('footer svg[aria-label=ZIPP]').length, 1);
  assert.equal((await save({ newsletters: false }, 'other')).status, 400);
  assert.equal((await save({ newsletters: 'false' })).status, 400);
  assert.equal((await save({ transactional: false })).status, 400);
  assert.equal((await current()).prefNewsletters, true);
  for (const status of ['suppressed', 'pending', 'bounced']) {
    await local.update(emailContacts).set({ status });
    const body = new URLSearchParams({ token: 'link', action: 'all' });
    assert.ok((await fetch(url + '/preferences', { method: 'POST', body })).ok);
    assert.equal((await current()).status, status);
    assert.ok((await save({ newsletters: true })).ok);
    assert.equal((await current()).status, status);
  }
});

test('campaign delivery rechecks consent, email, tenant and suppressions after scheduling', async () => {
  await local.insert(newsletters).values(['newsletter', 'promotion'].map(emailType =>
    ({ tenantId: 'shop', id: emailType, title: 'News', subject: 'News', emailType })));
  const check = (type: string) => campaignRecipients('shop', type, [recipient]);
  assert.equal((await check('promotion'))[0].type, 'marketing');
  await local.delete(unsubscribeTokens);
  const [news] = await check('newsletter');
  assert.equal(news.type, 'newsletters');
  assert.ok(news.token);
  assert.ok((await save({ marketing: false }, news.token)).ok);
  assert.deepEqual(await check('promotion'), []);
  assert.equal((await check('newsletter')).length, 1);
  assert.deepEqual(await campaignRecipients('shop', 'newsletter', [{ ...recipient, email: 'another@example.test' }]), []);
  assert.deepEqual(await campaignRecipients('other', 'newsletter', [recipient]), []);
  await local.update(newsletters).set({ puckData: JSON.stringify({ attachedPromotion: { title: 'Sale', html: '<p>Sale</p>' } }) });
  assert.deepEqual(await check('newsletter'), []);
  await local.update(newsletters).set({ puckData: null });
  await local.insert(bouncedEmails).values({ email: recipient.email, isActive: true, bounceType: 'hard' });
  assert.deepEqual(await check('newsletter'), []);
});
