// node --import tsx --test tests/age-cards.test.ts
import { mockImageAccounting } from "./mockImageAccounting";
import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { R2_CONFIG, r2Client } from "../server/config/r2";
import { prepareBirthdayTheme, renderBirthdayTemplate } from "../server/utils/birthdayCardEmail";
import { ageCards, birthdayAge, birthdayTemplateFor, isAgeCardList } from "../shared/ageCards";

const today = new Date(2026, 5, 15);
const all = ageCards.map(({ id }) => id);

function mockStorage(t: test.TestContext) {
  mockImageAccounting(t);
  const original = { ...R2_CONFIG };
  t.after(() => { Object.assign(R2_CONFIG, original); });
  Object.assign(R2_CONFIG, { publicUrl: "https://images.example.org", isConfigured: true });
  const puts: { Key: string; ContentType: string; Body: Buffer }[] = [];
  t.mock.method(r2Client, "send", async ({ constructor, input }: any) => {
    if (constructor.name === "HeadObjectCommand") throw { $metadata: { httpStatusCode: 404 } };
    if (constructor.name === "PutObjectCommand") puts.push(input);
    return {};
  });
  return puts;
}

test("the age matches the birthday being celebrated, even a few days early or late", () => {
  assert.equal(birthdayAge("2013-06-15", today), 13);
  assert.equal(birthdayAge("2013-06-18", today), 13);
  assert.equal(birthdayAge("2013-06-12", today), 13);
  assert.equal(birthdayAge("2013-01-02", new Date(2025, 11, 30)), 13);
  assert.equal(birthdayAge("2012-12-30", new Date(2026, 0, 2)), 13);
  assert.equal(birthdayAge("2024-02-29", new Date(2026, 1, 28)), 2);
  assert.equal(birthdayAge("2026-06-10", today), 0);
  for (const bad of [null, undefined, "", "06-15", "2013-13-01", "2013-02-31", "2027-01-01"]) {
    assert.equal(birthdayAge(bad, today), undefined);
  }
});

test("customers get the card for their age and everyone else gets the active card", () => {
  const settings = { emailTemplate: "flowers", ageCardGroups: all as string[] };
  const at = (age: number) => birthdayTemplateFor(settings, { birthday: `${2026 - age}-06-15` }, today);
  for (const [age, card] of [
    [0, "age-toddlers"], [4, "age-toddlers"], [5, "age-kids"], [12, "age-kids"], [13, "age-teens"], [19, "age-teens"],
    [20, "flowers"], [59, "flowers"], [60, "age-seniors"], [101, "age-seniors"],
  ] as const) assert.equal(at(age), card, String(age));
  assert.equal(birthdayTemplateFor(settings, {}, today), "flowers");
  assert.equal(birthdayTemplateFor(settings, { dateOfBirth: "2011-06-15" }, today), "age-teens");
  const teen = { birthday: "2011-06-15" };
  assert.equal(birthdayTemplateFor({ ...settings, ageCardGroups: ["age-kids"] }, teen, today), "flowers");
  assert.equal(birthdayTemplateFor({ ...settings, ageCardGroups: [] }, teen, today), "flowers");
  assert.equal(birthdayTemplateFor({ emailTemplate: null, ageCardGroups: null }, teen, today), "default");
});

test("only known age groups can be saved", () => {
  assert.ok(isAgeCardList([]) && isAgeCardList(all));
  for (const bad of [null, "age-kids", ["custom"], [1], [null], ["age-kids", "__proto__"]]) assert.equal(isAgeCardList(bad), false);
});

test("age cards have their own artwork and copy until the business edits them", async (t) => {
  const puts = mockStorage(t);
  for (const { id, image, message } of ageCards) {
    const theme = await prepareBirthdayTheme("acme", id, null);
    const html = renderBirthdayTemplate(id, { firstName: "Jules", brandName: "Acme", message: "The active card's message", customThemeData: theme });
    assert.ok(html.includes("https://images.example.org/birthday-covers/v1/" + image.split("/").pop()), id);
    assert.ok(html.includes(message.replaceAll("'", "&#39;")) || html.includes(message), id);
    assert.match(html, /Happy Birthday, Jules!/);
    assert.doesNotMatch(html, /The active card/);
  }
  assert.deepEqual(puts.map(({ ContentType }) => ContentType), ["image/gif", "image/gif", "image/jpeg", "image/jpeg"]);
  for (const { Body } of puts) {
    const { width, height, pageHeight = height } = await sharp(Body).metadata();
    assert.deepEqual([width, pageHeight], [720, 360]);
    assert.ok(Body.length < 300_000);
  }

  // A design saved before themes were keyed by template belongs to the custom card.
  const legacy = await prepareBirthdayTheme("acme", "age-kids", JSON.stringify({ title: "Old custom card" }));
  assert.equal(legacy.title, undefined);
  const edited = JSON.stringify({ themes: { "age-kids": { title: "Go {{first_name}}!", message: "<p>Edited</p>", hideCover: true } } });
  const html = renderBirthdayTemplate("age-kids", { firstName: "Jules", customThemeData: await prepareBirthdayTheme("acme", "age-kids", edited) });
  assert.match(html, /Go Jules!/);
  assert.match(html, /Edited/);
  assert.doesNotMatch(html, /blast off|<img/);
});

test("a repositioned animated cover keeps every frame", async (t) => {
  const puts = mockStorage(t);
  const source = await sharp("client/public/images/birthday/age-toddlers.gif").metadata();
  const saved = { themes: { "age-toddlers": { imageScale: 1.5, imagePosition: { x: 20, y: 0 } } } };
  const theme = await prepareBirthdayTheme("acme", "age-toddlers", saved);
  assert.match(theme.imageUrl!, /card-images\/acme\/birthday-covers\/v1\/age-toddlers\.gif\/crops\/\w+\.gif$/);
  assert.equal(puts[0].ContentType, "image/gif");
  const meta = await sharp(puts[0].Body, { animated: true }).metadata();
  assert.ok(source.pages! > 1);
  assert.deepEqual([meta.format, meta.width, meta.pageHeight, meta.pages, meta.delay], ["gif", 720, 360, source.pages, source.delay]);
});
