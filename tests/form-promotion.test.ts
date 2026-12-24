import test from 'node:test';
import assert from 'node:assert/strict';
import { formPromotions, previewFormPromotion, publicFormData } from '../shared/formPromotion.server';

const template = {
  id: 'offer', tenantId: 'shop', title: 'Thank you', type: 'sale', description: 'A little extra',
  content: '<p onclick="bad()">Redeem <strong>today</strong></p><script>bad()</script>',
  termsContent: '<p>In store only</p><a href="javascript:bad()">Read more</a>',
  promotionalCodes: '["SAVE20"]', usageCount: 4, maxUses: 5, isActive: true,
  validFrom: new Date('2027-01-01T00:00:00Z'), validTo: new Date('2027-01-31T23:59:59Z'),
};
const form = (settings: object) => ({ tenantId: 'shop', formData: JSON.stringify({ settings }) });
const noRelease = async () => { throw new Error('Unexpected release'); };

test('public form loads retain the thank-you message without exposing a promotion reference', () => {
  const { formData } = form({ successMessage: 'Welcome!', successPromotionId: 'offer' });
  assert.deepEqual(publicFormData(formData), { settings: { successMessage: 'Welcome!' } });
});

test('preview distinguishes all availability states and includes the boundary dates', () => {
  const status = (changes: Partial<typeof template>, now = template.validFrom) =>
    previewFormPromotion({ ...template, ...changes }, now).status;
  assert.equal(status({}), 'active');
  assert.equal(status({}, template.validTo), 'active');
  assert.equal(status({ isActive: false }), 'inactive');
  assert.equal(status({}, new Date(+template.validFrom - 1)), 'scheduled');
  assert.equal(status({}, new Date(+template.validTo + 1)), 'expired');
  assert.equal(status({ usageCount: 5 }), 'exhausted');
  assert.equal(status({ usageCount: 6 }), 'exhausted');
});

test('public offer is sanitized, contains only the shared code and omits private template fields', async () => {
  const settings = { successPromotionId: 'offer' };
  const screen = (codes: string) => formPromotions(form(settings), async () =>
    ({ ...template, promotionalCodes: codes }), noRelease).screen();
  const promotion = await screen(template.promotionalCodes);
  assert.ok(promotion);
  assert.equal(promotion.code, 'SAVE20');
  assert.equal(promotion.description, template.description);
  assert.equal(promotion.validTo, template.validTo.toISOString());
  assert.equal(promotion.maxUses, 5);
  assert.match(promotion.contentHtml, /<strong>today<\/strong>/);
  assert.match(promotion.termsHtml!, /In store only/);
  assert.doesNotMatch(JSON.stringify(promotion), /bad\(|javascript:|onclick|tenantId|usageCount|promotionalCodes/);
  assert.deepEqual(previewFormPromotion(template).promotion, promotion);
  for (const codes of ['["PRIVATE1","PRIVATE2"]', 'not json', '[]']) {
    const offer = await screen(codes);
    assert.ok(offer);
    assert.equal(offer.code, undefined);
    assert.doesNotMatch(JSON.stringify(offer), /PRIVATE/);
  }
});

test('one recorded signup claims the last use once for both channels', async () => {
  const settings = { successPromotionId: 'offer', promotionEnabled: true, promotionId: 'offer' };
  const claims: string[][] = [];
  const deliveries: string[] = [];
  const claim = async (id: string, tenant: string) => {
    claims.push([id, tenant]);
    return claims.length === 1 ? { ...template, usageCount: 5 } : undefined;
  };
  const send = async (offer: typeof template) => { deliveries.push(offer.id); };
  const first = formPromotions(form(settings), claim, noRelease);
  const [, screen] = await Promise.all([first.email(send), first.screen()]);
  assert.equal(screen?.code, 'SAVE20');
  assert.deepEqual(claims, [['offer', 'shop']]);
  const second = formPromotions(form(settings), claim, noRelease);
  assert.equal(await second.screen(), undefined);
  await second.email(send);
  assert.deepEqual(deliveries, ['offer']);
  assert.equal(claims.length, 2);
});

test('no screen claim on email-only forms, missing settings or malformed form data', async () => {
  let attempts = 0;
  for (const record of [form({ promotionEnabled: true, promotionId: 'offer' }), form({}), { tenantId: 'shop', formData: '{' }]) {
    const offers = formPromotions(record, async () => { attempts++; return template; }, noRelease);
    assert.equal(await offers.screen(), undefined);
  }
  assert.equal(attempts, 0);
});

test('only failed email-only reservations are returned to the template', async t => {
  t.mock.method(console, 'error', () => {});
  const released: string[] = [];
  for (const successPromotionId of [undefined, 'offer', 'different']) {
    const offers = formPromotions(form({ successPromotionId, promotionEnabled: true, promotionId: 'offer' }),
      async id => ({ ...template, id }), async id => { released.push(id); });
    await offers.email(async () => { throw new Error('Email failed'); });
    assert.equal(!!(await offers.screen()), !!successPromotionId);
  }
  assert.deepEqual(released, ['offer', 'offer']);
  const failed = formPromotions(form({ successPromotionId: 'offer' }), async () => { throw new Error('Unavailable'); }, noRelease);
  assert.equal(await failed.screen(), undefined);
});
