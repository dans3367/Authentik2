import test from "node:test";
import assert from "node:assert/strict";
import {
  contrast,
  promotionEndDate,
  promotionPalette,
  readPromotionDesign,
  splitDiscount,
  writePromotionDesign,
} from "../shared/promotionTemplates";
import { renderPromotionEmailWrapper } from "../shared/promotionTypeTheme";
import { previewFormPromotion } from "../shared/formPromotion.server";
import { renderDesignedPromotion } from "../shared/promotionEmail.server";
import { readNewsletterPromotion } from "../server/utils/newsletterPromotion";
import { designedPromotionEmail } from "../server/utils/promotionTerms";

const STYLED = ["simple", "boutique", "coupon", "spotlight"] as const;
const offer = {
  id: "1", title: "20% off all items in shop", type: "birthday", description: "For our preferred customers",
  content: "<p>{{first_name}}, here is your promotion!</p>", termsContent: "<p>In store only</p>",
  promotionalCodes: '["SAVE100"]', validFrom: null, validTo: new Date("2027-02-01T05:59:59.999Z"),
  isActive: true, usageCount: 0, maxUses: null,
};

test("a design round-trips through metadata; older offers and bad values fall back", () => {
  const design = { template: "coupon", accent: "#aa3300", language: "es", timeZone: "America/Chicago" } as const;
  const saved = writePromotionDesign(design, '{"codesEnabled":true,"borderStyle":"dotted"}');
  assert.deepEqual(readPromotionDesign(saved), design);
  assert.equal(JSON.parse(saved).codesEnabled, true);
  assert.equal("borderStyle" in JSON.parse(saved), false);
  for (const metadata of [null, "", "not json", "[]", '{"designTemplate":"template-5"}']) {
    assert.equal(readPromotionDesign(metadata).template, "classic");
  }
  assert.equal(readPromotionDesign('{"accentColor":"red;background:url(x)"}').accent, undefined);
});

test("offers without a design render exactly as before", () => {
  const params = { title: "Sale", type: "sale", contentHtml: "<p>Now</p>", code: "A1" };
  assert.equal(
    renderPromotionEmailWrapper({ ...params, design: readPromotionDesign(null), validTo: offer.validTo }),
    renderPromotionEmailWrapper(params),
  );
  assert.equal(renderDesignedPromotion({ ...offer, metadata: null }), undefined);
});

test("every design keeps the whole offer after newsletter sanitizing", () => {
  for (const template of STYLED) {
    const metadata = writePromotionDesign({ template, accent: "#c98f1b", language: "en", timeZone: "America/Chicago" });
    const html = renderDesignedPromotion({ ...offer, metadata }, "https://example.com/terms")!;
    const copy = readNewsletterPromotion(JSON.stringify({ attachedPromotion: { title: "x", html } }))!.html;
    for (const text of ["SAVE100", "For our preferred customers", "here is your promotion!", "https://example.com/terms",
      "Valid until January 31, 2027"]) assert.ok(copy.includes(text), template + ": " + text);
    const styles = (value: string) => [...value.matchAll(/style="([^"]*)"/g)].map(m => m[1].split(";").filter(Boolean).length);
    assert.deepEqual(styles(copy), styles(html), template + " lost styles");
  }
});

test("the simple design is a solid white panel with the title above its text", () => {
  const metadata = writePromotionDesign({ template: "simple", accent: "#c98f1b" });
  const html = renderDesignedPromotion({ ...offer, metadata })!;
  assert.match(html, /background-color:#ffffff;text-align:left;"><h2[\s\S]*20% off all items[\s\S]*For our preferred customers[\s\S]*here is your promotion!/);
  assert.deepEqual([...html.matchAll(/background[^:;"]*:([^;"]*)/g)].map(m => m[1]), ["#ffffff"]);
});

test("titles are escaped and private code lists stay private", () => {
  for (const template of STYLED) {
    const metadata = writePromotionDesign({ template });
    const html = renderDesignedPromotion({ ...offer, metadata, title: "<b>Hi</b> & bye", promotionalCodes: '["ONE1","TWO2"]' })!;
    assert.match(html, /&lt;b&gt;Hi&lt;\/b&gt; &amp; bye/);
    assert.doesNotMatch(html, /ONE1|TWO2|undefined|null/);
  }
});

test("stand-alone offer emails use the recipient's name", () => {
  const metadata = writePromotionDesign({ template: "boutique" });
  const html = designedPromotionEmail({ ...offer, metadata }, "shop", { firstName: "Ana" }, "Gold Skin")!;
  assert.match(html, /Ana, here is your promotion!/);
  assert.match(html, /\/p\/shop\/1\/terms/);
  assert.equal(designedPromotionEmail(null, "shop", {}, ""), undefined);
});

test("form visitors receive only the layout and accent", () => {
  const metadata = writePromotionDesign({ template: "spotlight", accent: "#123456", timeZone: "UTC" }, { secret: 1 });
  assert.deepEqual(previewFormPromotion({ ...offer, metadata }).promotion.design, { template: "spotlight", accent: "#123456" });
  assert.equal("design" in previewFormPromotion({ ...offer, metadata: null }).promotion, false);
});

test("the coupon enlarges a leading discount only", () => {
  assert.deepEqual(splitDiscount("20% off all items"), { amount: "20%", word: "off", rest: "All items" });
  assert.deepEqual(splitDiscount("20 % de descuento en tu pedido"), { amount: "20%", word: "de descuento", rest: "En tu pedido" });
  assert.deepEqual(splitDiscount("$15 off"), { amount: "$15", word: "off", rest: "" });
  for (const title of ["Free bag", "100% cotton", "Buy one, get 20% off", "20% offline"]) assert.equal(splitDiscount(title), undefined);
});

test("the end date is the day chosen by the owner, in their language", () => {
  const design = { template: "boutique", timeZone: "America/Chicago" } as const;
  assert.equal(promotionEndDate(offer.validTo, design), "Valid until January 31, 2027");
  assert.equal(promotionEndDate(offer.validTo, { ...design, language: "es" }), "Válido hasta el 31 de enero de 2027");
  assert.equal(promotionEndDate(null, design), "");
  assert.match(promotionEndDate(offer.validTo, { ...design, timeZone: "nowhere" }), /^Valid until /);
});

test("text stays readable with any accent", () => {
  for (const accent of ["#c98f1b", "#ffffff", "#000000", "#ffff00", "#0000ff", "#808080", "#ff0000", "#00ff88"]) {
    const c = promotionPalette(accent);
    for (const [text, background] of [[c.heading, c.tint], [c.body, c.tint], [c.body, "#ffffff"], [c.label, c.tint],
      [c.onAccent, c.accent], [c.bright, c.dark], [c.dark, c.bright], [c.onDark, c.dark], [c.heading, "#ffffff"]]) {
      assert.ok(contrast(text, background) >= 4.5, `${accent}: ${text} on ${background}`);
    }
  }
});
