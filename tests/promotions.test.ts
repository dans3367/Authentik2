import test from "node:test";
import assert from "node:assert/strict";
import { createPromotionSchema, updatePromotionSchema } from "../shared/schema";
import { renderPromotionEmailWrapper } from "../shared/promotionTypeTheme";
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
  for (const editor of ["v1", "v2", "v3", "notion"]) {
    const copy = readNewsletterPromotion(JSON.stringify({ editor, attachedPromotion }));
    assert.ok(copy);
    assert.equal(copy.title, title);
    assert.match(copy.html, /OFFER20/);
    assert.match(copy.html, /https:\/\/example.com\/p\/shop\/1\/terms/);
    assert.doesNotMatch(copy.html, /bad\(\)/);
    assert.equal(readNewsletterPromotion(JSON.stringify({ editor })), undefined);
  }
});
