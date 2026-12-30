import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { emailCategories, emailPreferences, noSubscriptions, type EmailPreferences } from '@shared/emailPreferences';
import { unsubscribeTokens, emailContacts, emailActivity } from '@shared/schema';
import { db } from '../../db';
import { fetchCustomerHeader } from '../../utils/newsletterEmailWrapper';
import { preferencesPage, preferencesError } from './preferencesPage';

export const unsubscribeRoutes = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
const tokenSchema = z.string().min(1).max(512);
const preferencePatch = z.object({
  marketing: z.boolean(), birthdays: z.boolean(), newsletters: z.boolean(),
  customerEngagement: z.boolean(), surveysForms: z.boolean(),
}).partial().strict();

async function findToken(token: string) {
  return db.query.unsubscribeTokens.findFirst({ where: eq(unsubscribeTokens.token, token) });
}

async function savePreferences(token: string, updates: Partial<EmailPreferences>, oneClick = false) {
  const row = await findToken(token);
  if (!row) return;
  return db.transaction(async tx => {
    const where = and(eq(emailContacts.id, row.contactId), eq(emailContacts.tenantId, row.tenantId));
    // Serialize changes from different links so a partial edit cannot undo another opt-out.
    const [contact] = await tx.select().from(emailContacts).where(where).for('update');
    if (!contact) return;
    const previous = emailPreferences(contact);
    const preferences = { ...previous, ...updates };
    const changed = emailCategories.filter(({ key }) => previous[key] !== preferences[key]);
    const allOff = !Object.values(preferences).some(Boolean);
    const now = new Date();
    // Only an explicit opt-in can reactivate an unsubscribed contact. Never lift other blocks.
    let status = contact.status;
    if (status === 'active' && allOff) status = 'unsubscribed';
    if (status === 'unsubscribed' && !allOff) status = 'active';

    await tx.update(emailContacts).set({
      status,
      prefMarketing: preferences.marketing,
      prefBirthdays: preferences.birthdays,
      prefNewsletters: preferences.newsletters,
      prefCustomerEngagement: preferences.customerEngagement,
      prefSurveysForms: preferences.surveysForms,
      birthdayUnsubscribedAt: preferences.birthdays ? null : contact.birthdayUnsubscribedAt ?? now,
      birthdayUnsubscribeReason: preferences.birthdays ? null : contact.birthdayUnsubscribeReason,
      updatedAt: now,
    }).where(where);

    if (oneClick && !row.usedAt) {
      await tx.update(unsubscribeTokens).set({ usedAt: now }).where(eq(unsubscribeTokens.id, row.id));
    }
    if (changed.length || status !== contact.status) {
      await tx.insert(emailActivity).values({
        contactId: row.contactId, tenantId: row.tenantId, occurredAt: now,
        activityType: allOff ? 'unsubscribed' : 'preference_updated',
        activityData: JSON.stringify({
          source: oneClick ? 'unsubscribe_one_click' : 'preference_page', tokenId: row.id,
          categories: allOff ? 'all' : changed.map(c => c.type),
          unsubscribedFrom: changed.filter(c => !preferences[c.key]).map(c => c.type),
          preferences,
        }),
      });
    }
    return { email: contact.email, preferences, tenantId: row.tenantId };
  });
}

unsubscribeRoutes.use((_req, res, next) => {
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  next();
});

// Mail client one-click POSTs keep the existing global unsubscribe behavior.
unsubscribeRoutes.post('/', async (req, res) => {
  const token = tokenSchema.safeParse(req.body?.token || req.query.token);
  if (!token.success) return res.status(400).end();
  try {
    await savePreferences(token.data, noSubscriptions, true);
    return res.status(204).end();
  } catch (error) {
    console.error('[EmailRoutes] Unsubscribe failed', error);
    return res.status(500).end();
  }
});

unsubscribeRoutes.get('/', limiter, async (req, res) => {
  const token = tokenSchema.safeParse(req.query.token);
  res.type('html');
  if (!token.success) return res.status(400).send(preferencesError('Missing or invalid unsubscribe link.'));
  try {
    const row = await findToken(token.data);
    const contact = row && await db.query.emailContacts.findFirst({
      where: and(eq(emailContacts.id, row.contactId), eq(emailContacts.tenantId, row.tenantId)),
    });
    if (!contact) return res.status(400).send(preferencesError('This unsubscribe link is invalid.'));
    const type = typeof req.query.type === 'string' ? req.query.type : undefined;
    return res.send(preferencesPage(token.data, contact.email, emailPreferences(contact), await fetchCustomerHeader(contact.tenantId), type));
  } catch (error) {
    console.error('[EmailRoutes] Loading preferences failed', error);
    return res.status(500).send(preferencesError('Failed to load preferences. Please try again later.'));
  }
});

// Native HTML forms also work in mail viewers without JavaScript. Only submit
// differences from the displayed settings, even if the page was open for days.
function formChanges(body: Record<string, unknown>) {
  if (body.action === 'all') return noSubscriptions;
  if (body.action !== 'save') return;
  const patch: Partial<EmailPreferences> = {};
  for (const { key } of emailCategories) {
    const previous = body['previous_' + key];
    if (previous !== 'on' && previous !== 'off') return;
    if (body[key] !== undefined && body[key] !== 'on') return;
    const checked = body[key] === 'on';
    if (checked !== (previous === 'on')) patch[key] = checked;
  }
  return patch;
}

unsubscribeRoutes.post('/preferences', limiter, async (req, res) => {
  const form = req.is('application/x-www-form-urlencoded');
  const fail = (status: number, error: string) => form
    ? res.status(status).type('html').send(preferencesError(error))
    : res.status(status).json({ success: false, error });
  const token = tokenSchema.safeParse(req.body?.token);
  if (!token.success) return fail(400, 'Missing or invalid token.');
  const changes = preferencePatch.safeParse(form ? formChanges(req.body)
    : req.body.unsubscribeAll === true ? noSubscriptions : req.body.preferences);
  if (!changes.success || (!form && !Object.keys(changes.data).length)) return fail(400, 'Invalid preferences.');
  try {
    const result = await savePreferences(token.data, changes.data);
    if (!result) return fail(400, 'This unsubscribe link is invalid.');
    if (form) return res.type('html').send(preferencesPage(token.data, result.email, result.preferences, await fetchCustomerHeader(result.tenantId), undefined, true));
    return res.json({ success: true });
  } catch (error) {
    console.error('[EmailRoutes] Saving preferences failed', error);
    return fail(500, 'Failed to save preferences. Please try again.');
  }
});
