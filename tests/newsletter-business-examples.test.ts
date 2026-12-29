import assert from "node:assert/strict";
import test from "node:test";
import { completeOnboardingSchema, createCompanySchema, updateCompanySchema } from "../shared/schema.ts";
import { businessExamples, promotionExamples } from "../client/src/components/newsletter/editor-v3/businessExamples";

test("onboarding collects a short business type independently of the legal structure", () => {
  const fields = { accountType: "business", companyName: "Test Bakery", replyToEmail: "hello@example.com", language: "en", geographicalLocation: "north-america", businessDescription: "We bake donuts daily." };
  for (const businessType of [undefined, "   ", "a".repeat(101), "test\0shop"]) {
    assert.equal(completeOnboardingSchema.safeParse({ ...fields, businessType }).success, false);
  }
  const result = completeOnboardingSchema.parse({ ...fields, businessType: "  Donut shop  " });
  assert.ok(result.accountType === "business");
  const { businessType } = result;
  assert.equal(businessType, "Donut shop");
  const company = { name: "Example", companyType: "LLC", businessType };
  assert.deepEqual(createCompanySchema.parse(company), company);
  assert.equal(updateCompanySchema.parse({ ...company, businessType: "" }).businessType, "");
  assert.equal(updateCompanySchema.parse({ name: "Example" }).businessType, undefined);
});

test("specific products take precedence and support common spellings", () => {
  for (const type of ["Donut shop", "DOUGHNUTS & Coffee", "Donut bakery", "Tienda de donas"]) {
    const examples = businessExamples(type);
    assert.equal(examples.length, 3);
    for (const { prompt } of examples) assert.match(prompt, /donut/i);
    assert.match(examples[0].hint, /maple pecan/i);
  }
  assert.match(businessExamples("Cookie company")[0].hint, /chocolate chip/i);
  assert.match(businessExamples("Café")[0].hint, /latte/i);
  assert.match(businessExamples("Yoga studio")[0].prompt, /class/i);
});

test("custom types are carried into every prompt and missing types stay neutral", () => {
  const general = businessExamples(null);
  assert.deepEqual(businessExamples("  "), general);
  const custom = businessExamples("Piano restoration");
  assert.match(custom[0].hint, /Piano restoration/);
  custom.forEach(({ prompt }, index) => {
    assert.match(prompt, /Piano restoration/);
    assert.doesNotMatch(general[index].prompt, /donut|coffee|gym|piano/i);
  });
});

test("promotion cards use the business category and stay useful for custom and missing types", () => {
  for (const [type, topic] of [
    ["DOUGHNUTS & Coffee", /donut/i], ["Café", /coffee/i], ["Yoga studio", /class/i],
    ["Tire shop", /tire/i], ["Tyre centre", /tire/i], ["Tienda de llantas", /tire/i],
    ["Florist", /bouquet|flowers|flower|floral/i], ["Piano restoration", /Piano restoration/],
  ] as const) {
    const cards = promotionExamples(type);
    assert.equal(cards.length, 3);
    assert.equal(new Set(cards.map(card => card.name)).size, 3);
    for (const { name, hint, prompt } of cards) {
      assert.match(name + " " + hint, topic);
      assert.ok(prompt.includes(type));
      assert.doesNotMatch(prompt, /example\.com|BREW20/);
    }
  }
  assert.deepEqual(promotionExamples("  "), promotionExamples(null));
  for (const { prompt } of promotionExamples()) assert.doesNotMatch(prompt, /coffee|donuts|yoga|piano|business type/i);
});
