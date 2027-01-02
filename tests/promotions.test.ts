import test from "node:test";
import assert from "node:assert/strict";
import { createNewsletterSchema, createPromotionSchema, updatePromotionSchema } from "../shared/schema";
import { renderPromotionEmailWrapper } from "../shared/promotionTypeTheme";
import { acceptsCampaign } from "../server/utils/campaignPreferences";
import { promotionTermsUrl, appendPromotionTermsLink } from "../server/utils/promotionTerms";
import { readNewsletterPromotion } from "../server/utils/newsletterPromotion";

test("a promotion needs only a title and content and accepts JSON dates", () => {
  const fields = { title: "  This weekend  ", content: "<p>Save 10%</p>" };
  const offer = createPromotionSchema.parse(fields);
  assert.equal(offer.title, "This weekend");
  assert.equal(offer.isActive, true);
  assert.equal(offer.validTo, undefined);
  const validFrom = "2027-04-01T05:00:00.000Z";
  const validTo = "2027-04-02T04:59:59.999Z";
  assert.equal(createPromotionSchema.parse({ ...fields, validFrom, validTo }).validTo?.toISOString(), validTo);
  assert.throws(() => createPromotionSchema.parse({ ...fields, validFrom: validTo, validTo: validFrom }));
  assert.throws(() => createPromotionSchema.parse({ ...fields, maxUses: 0 }));
  const clear = { validFrom: null, validTo: null, maxUses: null, promotionalCodes: [] };
  assert.deepEqual(updatePromotionSchema.parse(clear), clear);
});

test("newsletter copies keep links and a shared code, escape plain text and discard unsafe markup", () => {
  const title = "Friends & <family>";
  const html = renderPromotionEmailWrapper({
    title,
    type: "sale",
    description: "<script>fake</script>",
    contentHtml: "<p>Save now</p>",
    termsUrl: "https://example.com/p/shop/1/terms",
    code: "OFFER20",
  });
  assert.match(html, /Friends &amp; &lt;family&gt;/);
  assert.match(html, /&lt;script&gt;/);
  const attachedPromotion = { title, html: html + "<script>bad()</script>" };
  for (const editor of ["v1", "v2", "v3"]) {
    const copy = readNewsletterPromotion(JSON.stringify({ editor, attachedPromotion }));
    assert.ok(copy);
    assert.equal(copy.title, title);
    assert.match(copy.html, /OFFER20/);
    assert.match(copy.html, /https:\/\/example.com\/p\/shop\/1\/terms/);
    assert.doesNotMatch(copy.html, /bad\(\)/);
    assert.equal(readNewsletterPromotion(JSON.stringify({ editor })), undefined);
  }
});

test("promotions respect marketing preferences independently of newsletter preferences", () => {
  const newsletterOnly = { prefNewsletters: true, prefMarketing: false };
  const marketingOnly = { prefNewsletters: false, prefMarketing: true };
  // Emails from the retired Advertise section send as promotions.
  for (const type of ["promotion", "advertise"]) {
    assert.equal(acceptsCampaign(type, newsletterOnly), false);
    assert.equal(acceptsCampaign(type, marketingOnly), true);
    assert.equal(acceptsCampaign(type, {}), false);
  }
  for (const type of ["newsletter", null]) {
    assert.equal(acceptsCampaign(type, newsletterOnly), true);
    assert.equal(acceptsCampaign(type, marketingOnly), false);
  }
});

test("creating a campaign persists its kind and defaults legacy drafts to newsletters", () => {
  const draft = { title: "December", subject: "Our winter collection" };
  for (const emailType of ["promotion", "newsletter", "advertise"]) {
    assert.equal(createNewsletterSchema.parse({ ...draft, emailType }).emailType, emailType);
  }
  assert.equal(createNewsletterSchema.parse(draft).emailType, "newsletter");
});

test("offers link to baseline terms even without custom conditions", () => {
  const promotion = { id: "offer", termsContent: null };
  const url = promotionTermsUrl(promotion, "coffee shop");
  assert.ok(url?.endsWith("/p/coffee%20shop/offer/terms"));
  assert.ok(appendPromotionTermsLink("Offer", promotion, "coffee shop").includes(`href="${url}"`));
  assert.equal(promotionTermsUrl(promotion, null), null);
});
