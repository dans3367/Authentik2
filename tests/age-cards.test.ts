// node --import tsx --test tests/age-cards.test.ts
import { mockImageAccounting } from "./mockImageAccounting";
import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { R2_CONFIG, r2Client } from "../server/config/r2";
import { prepareBirthdayTheme, renderBirthdayTemplate } from "../server/utils/birthdayCardEmail";
import { ageCards, ageDesigns, birthdayAge, birthdayTemplateFor, isAgeCardList, colorPairsFor } from "../shared/ageCards";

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
    [0, "age-toddlers"], [4, "age-toddlers"], [5, "age-kids"], [12, "age-kids"], [13, "age-teens"], [17, "age-teens"],
    [18, "flowers"], [19, "flowers"],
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

test("all age libraries publish distinct looping email covers", async (t) => {
  const puts = mockStorage(t);
  const designs = Object.entries(ageDesigns).flatMap(([group, items]) => items!.map((item) => ({ group, ...item })));
  assert.deepEqual([ageDesigns["age-toddlers"]!.length, ageDesigns["age-kids"]!.length], [15, 15]);
  assert.equal(ageDesigns["age-teens"]!.length, 15);
  assert.equal(ageDesigns["age-seniors"]!.length, 10);
  for (const key of ["id", "image", "message"] as const) assert.equal(new Set(designs.map((d) => d[key])).size, designs.length);
  for (const { group, image, message, background } of designs) {
    const saved = { themes: { [group]: { imageUrl: image, message, backgroundGradient: background } } };
    const theme = await prepareBirthdayTheme("acme", group, JSON.stringify(saved));
    const html = renderBirthdayTemplate(group, { firstName: "Pat", customThemeData: theme });
    assert.ok(html.includes("https://images.example.org/birthday-covers/v1/" + image.split("/").pop()));
    assert.ok(html.includes(background));
    assert.ok(html.includes(message.replaceAll("'", "&#39;")) || html.includes(message), image);
    const { ContentType, Body } = puts.at(-1)!;
    assert.equal(ContentType, "image/gif");
    assert.ok(Body.length < 300_000);
    const meta = await sharp(Body, { animated: true }).metadata();
    assert.deepEqual([meta.width, meta.pageHeight, meta.loop], [720, 360, 0]);
    assert.ok(meta.pages! > 1);
    const frame = (page: number) => sharp(Body, { page }).raw().toBuffer();
    assert.ok(!(await frame(0)).equals(await frame(Math.floor(meta.pages! / 3))));
    const poster = await sharp("client/public" + image.replace(/\.gif$/, ".webp")).metadata();
    assert.deepEqual([poster.width, poster.height], [320, 160]);
  }
  assert.equal(puts.length, designs.length);
});

for (const group of all) {
  test(`each ${group} design has a matched color pair without duplicating library entries`, async t => {
    const puts = mockStorage(t);
    const pairs = colorPairsFor(group);
    assert.ok(pairs);
    assert.equal(pairs.length, ageDesigns[group]!.length + 1);
    for (const pair of pairs) {
      const { original, alternate } = pair;
      const color = alternate.color;
      assert.deepEqual(pair.versions.map(item => item.color),
        group === "age-seniors" ? ["men", "women"] : ["boys", "girls"]);
      assert.notEqual(original.image, alternate.image);
      const saved = { themes: { [group]: {
        imageUrl: original.image, backgroundGradient: original.background, message: "Our birthday wish",
      } } };
      const theme = await prepareBirthdayTheme("acme", group, saved, color);
      assert.ok(theme.imageUrl?.endsWith(alternate.image.split("/").pop()!));
      assert.equal(theme.backgroundGradient, alternate.background);
      assert.equal(theme.message, "Our birthday wish");
      const body = puts.at(-1)!.Body;
      assert.ok(body.length < 300_000, pair.id);
      const first = sharp("client/public" + original.image);
      const base = await first.metadata();
      const alt = await sharp(body, { animated: true }).metadata();
      assert.deepEqual([alt.format, alt.width, alt.pageHeight ?? alt.height, alt.pages, alt.delay, alt.loop],
        [base.format, 720, 360, base.pages, base.delay, base.loop], pair.id);
      assert.ok(!(await first.raw().toBuffer()).equals(await sharp(body).raw().toBuffer()));
      if (base.format === "jpeg") continue;
      for (const version of [original, alternate]) {
        const poster = await sharp("client/public" + version.image.replace(/\.gif$/, ".webp")).metadata();
        assert.deepEqual([poster.width, poster.height], [320, 160]);
      }
    }
    assert.equal(puts.length, pairs.length);
  });
}

test("toddler colors respect custom frames, artwork and removed covers", async () => {
  const prepare = (extra: object) => prepareBirthdayTheme("acme", "age-toddlers", {
    themes: { "age-toddlers": { backgroundGradient: "#123456", ...extra } },
  }, "girls");
  assert.equal((await prepare({ imageUrl: "/images/birthday/toddler-dino.gif" })).backgroundGradient, "#123456");
  assert.equal((await prepare({ imageUrl: "https://example.org/own.png" })).imageUrl, "https://example.org/own.png");
  assert.equal((await prepare({ hideCover: true })).imageUrl, undefined);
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
  const alternate = await prepareBirthdayTheme("acme", "age-toddlers", saved, "boys");
  assert.match(alternate.imageUrl!, /age-toddlers-boys\.gif\/crops\/\w+\.gif$/);
  assert.deepEqual((await sharp(puts[1].Body, { animated: true }).metadata()).delay, source.delay);
});
