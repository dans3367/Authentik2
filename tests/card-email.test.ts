import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { R2_CONFIG, r2Client } from "../server/config/r2";
import { birthdayCardOffer } from "../server/utils/promotionTerms";
import { PROMOTION_TEMPLATES, writePromotionDesign } from "../shared/promotionTemplates";
import { renderCardOffer, birthdayArtwork, cardEmailText, defaultThemeImages, renderCardEmail, BACKGROUND_PRESETS } from "../shared/cardEmail";
import { birthdayRecipient, prepareBirthdayTheme, renderBirthdayTemplate } from "../server/utils/birthdayCardEmail";
import { birthdayCardSubject, replaceEmailPlaceholders } from "../server/utils/emailPlaceholders";

test("the shared templates match their strictly validated MJML sources", () => {
  execFileSync(process.execPath, [fileURLToPath(new URL("../scripts/build-card-email.mjs", import.meta.url)), "--check"]);
});

test("holiday cards put artwork above the personalized greeting and preserve readable text", () => {
  const html = renderCardEmail({
    title: "Happy New Year, {{first_name}}!",
    recipientName: "Renée Cruz",
    message: "<p>Wishing you a <strong>bright</strong> year.</p>",
    imageUrl: "https://example.org/fireworks.jpg?a=1&b=2",
    signature: "From {{company_name}}",
    brandName: "Oak & Bloom",
    backgroundGradient: "ocean-breeze",
  });
  assert.match(html, /<img[^>]+fireworks\.jpg\?a=1&amp;b=2[^>]*border-radius:\s*14px 14px 0 0[\s\S]*<h1[^>]*>Happy New Year, Renée!/);
  assert.equal(html.match(/<img\b/g)?.length, 1);
  assert.match(html, /<strong>bright<\/strong>/);
  assert.doesNotMatch(html, /<mj-|__[A-Z]+__|<!-- if |<!-- endif |Manage preferences|Birthday/);
  assert.equal(cardEmailText(html), "Happy New Year, Renée!\nWishing you a bright year.\nFrom Oak & Bloom");
});

test("card content cannot add MJML components or expand template slots", () => {
  const html = renderCardEmail({
    title: '"<Holiday>"',
    message: '<mj-include path="secret" /><p>__SIGNATURE__ {{first_name}}</p>',
    firstName: "__COVER__",
    signature: "Sam",
    imageUrl: "javascript:alert(1)",
  });
  assert.match(html, /aria-label="&quot;&lt;Holiday&gt;&quot;"/);
  assert.match(html, /<p>__SIGNATURE__ __COVER__<\/p>/);
  assert.doesNotMatch(html, /<img|javascript:|<mj-|secret/);
});

test("birthday subjects use the first name alone or a clean greeting without a name", () => {
  assert.equal(birthdayCardSubject("  Jules  "), "Happy Birthday, Jules!");
  assert.equal(birthdayCardSubject("María José"), "Happy Birthday, María José!");
  for (const missing of [null, undefined, "", "  ", "jules@example.org"]) {
    assert.equal(birthdayCardSubject(missing), "Happy Birthday!");
  }
  const contact = { lastName: "Jones", email: "jules@example.org" };
  assert.equal(replaceEmailPlaceholders("Happy Birthday, {{first_name}}!", contact), "Happy Birthday!");
});

test("birthday themes render a fluid document with a fixed Outlook wrapper and real JPG cover", async (t) => {
  const original = { ...R2_CONFIG };
  t.after(() => { Object.assign(R2_CONFIG, original); });
  Object.assign(R2_CONFIG, { publicUrl: "https://images.example.org", isConfigured: true });
  t.mock.method(r2Client, "send", async () => ({}));
  for (const [theme, path] of Object.entries(defaultThemeImages)) {
    const customThemeData = await prepareBirthdayTheme("acme", theme, {});
    const html = renderBirthdayTemplate(theme, { recipientName: "Jules", brandName: "Acme", customThemeData });
    assert.match(html, /name="viewport" content="width=device-width/);
    assert.match(html, /\[if mso \| IE\]><table[^>]*width="440"/);
    assert.match(html, /class="frame"[^>]*max-width:440px[^>]*>\s*<table[^>]*table-layout:\s*fixed[^>]*width="100%"/);
    assert.match(html, /<td[^>]*padding:\s*40px;/);
    assert.match(html, /bgcolor="#ffd9e4"/);
    assert.match(html, /class="[^"]*paper"[^>]*>\s*<table[^>]*table-layout:\s*fixed[^>]*width="100%"/);
    assert.match(html, /class="cover"[^>]*padding:0;/);
    const cover = html.match(/<img\b[^>]*>/)?.[0] || "";
    assert.ok(cover.includes(`src="https://images.example.org/birthday-covers/v1/${path.split("/").pop()}"`));
    assert.match(cover, /\bwidth="360"/);
    assert.match(cover, /border-radius:\s*20px 20px 0 0/);
    assert.doesNotMatch(html, /unsplash|picsum/);
    assert.match(html, /<img[\s\S]*<h1[^>]*>Happy Birthday, Jules![\s\S]*We hope[\s\S]*Acme/);
    assert.match(cover, /width:\s*100%/);
    assert.match(cover, /height:\s*auto/);
    assert.doesNotMatch(html, /background-image:\s*url|display:\s*(grid|flex)|<script|<iframe/);
    assert.match(html, /Happy Birthday, Jules!/);
  }
});

test("designs saved with a replaced cover use its new artwork", () => {
  for (const theme of ["confetti", "balloons"] as const) {
    const old = `/images/birthday/${theme}.jpg`;
    assert.equal(birthdayArtwork(theme, old), defaultThemeImages[theme]);
    assert.equal(birthdayArtwork("custom", old), defaultThemeImages[theme]);
  }
});

test("narrow birthday cards keep long greetings and offers inside the frame without a cover", () => {
  const html = renderBirthdayTemplate("custom", {
    recipientName: "Alexandra",
    promotionTitle: "A birthday treat",
    promotionContent: "Enjoy 20% off your next visit.",
    senderName: "Oak & Bloom",
    unsubscribeToken: "test",
  });
  assert.doesNotMatch(html, /<img|height="100%"/);
  assert.match(html, /@media only screen and \(max-width:464px\)[\s\S]*?\.frame [^{]*\{\s*padding:16px!important/);
  assert.match(html, /<h1[^>]*overflow-wrap:\s*anywhere;[^>]*>Happy Birthday, Alexandra!<\/h1>/);
  assert.match(html, /Oak &amp; Bloom[\s\S]*A birthday treat[\s\S]*Enjoy 20%[\s\S]*Manage preferences/);
  assert.equal(html.match(/<table\b/g)?.length, html.match(/<\/table>/g)?.length);
});

test("theme data and the designer use the same email markup, including edited text and cover", () => {
  const card = {
    title: "Hi, {{first_name}}!",
    message: '<p style="text-align: right"><strong>Enjoy</strong> your day.</p>',
    imageUrl: "https://example.org/cover.jpg?a=1&b=2",
    signature: "From {{company_name}}",
    backgroundGradient: "#ff9cB7",
  };
  const context = { recipientName: "Jules Jones", brandName: "Oak & Bloom" };
  for (const [id, value] of [
    ["custom", card],
    ["confetti", JSON.stringify({ themes: { confetti: card } })],
  ] as const) {
    const html = renderBirthdayTemplate(id, { ...context, customThemeData: value, message: "Old draft" });
    assert.equal(html, renderCardEmail({ ...context, ...card, birthday: true }));
    assert.match(html, /bgcolor="#ff9cB7"/);
    assert.match(html, /cover.jpg\?a=1&amp;b=2/);
    assert.match(html, /text-align: right/);
    assert.match(html, /From Oak &amp; Bloom/);
    assert.match(html, /Hi, Jules!/);
  }
});

test("all backgrounds have an inline solid fallback and an untrusted value is ignored", () => {
  for (const { id, style } of BACKGROUND_PRESETS) {
    const html = renderCardEmail({ title: "Hi", message: "Hello", backgroundGradient: id });
    assert.ok(html.includes(`bgcolor="${style.match(/#[a-f0-9]{6}/i)![0]}"`));
    assert.ok(html.includes(style));
  }
  const html = renderCardEmail({ title: "Hi", message: "Hello", backgroundGradient: "#ff00cc;position:fixed" });
  assert.doesNotMatch(html, /position:fixed/);
});

test("email stays readable without artwork and strips unsafe markup and oversized pasted dimensions", () => {
  const html = renderBirthdayTemplate("custom", {
    recipientName: "<Jules>",
    senderName: "A&B",
    customThemeData: {
      title: "{{firstName}} & friends",
      imageUrl: "blob:local-only",
      message:
        '<script>bad()</script><img src="https://example.org/img.png" width="1800" onerror="bad()"><p style="width:1200px">Hello</p>',
    },
  });
  assert.doesNotMatch(html, /<script|onerror|bad\(\)|1800|1200px|blob:|<Jules>/);
  assert.match(html, /&lt;Jules&gt; &amp; friends/);
  assert.match(html, /A&amp;B/);
  assert.match(html, /max-width:100%;height:auto/);
});

test("plain text retains promotion links and unsubscribe URLs without CSS or Outlook markup", () => {
  const data = {
    recipientName: "Jules Jones",
    message: "Hello {{first_name}} {{lastName}}",
    unsubscribeToken: "a+b",
    promotionTitle: "Your gift",
    promotionContent: '<a href="https://example.org/gift">Claim gift</a>',
  };
  const text = cardEmailText(renderBirthdayTemplate("default", data));
  assert.match(text, /Hello Jules Jones/);
  assert.match(text, /Claim gift \(https:\/\/example.org\/gift\)/);
  assert.match(text, /token=a%2Bb&type=birthdays/);
  assert.doesNotMatch(text, /<[^>]+>|@media|mso|PixelsPerInch/);
  assert.match(
    renderBirthdayTemplate("default", { ...data, promotionContent: undefined }),
    /Manage preferences/,
  );
});

test("removing the cover on a preset does not bring the stock image back at send time", () => {
  const html = renderBirthdayTemplate("default", {
    customThemeData: { themes: { default: { hideCover: true, imageUrl: null } } },
    message: "Enjoy your day!",
  });
  assert.doesNotMatch(html, /<img|images.unsplash.com/);
  assert.match(html, /Enjoy your day!/);
});


test("custom-address tests resolve one contact name for both subject and rich text", () => {
  const recipient = birthdayRecipient({ email: "username@example.org" }, { firstName: " María José ", lastName: "Rios" });
  const html = renderBirthdayTemplate("custom", {
    ...recipient,
    email: "username@example.org",
    brandName: "Helados Del Sur",
    senderName: "Old sender",
    customThemeData: {
      title: "Happy Birthday!",
      signature: "Awesome Corporation",
      message: "<p>Happy Birthday, <span>{{first_name}}</span>. Enjoy your day!</p>",
    },
  });
  assert.ok(html.includes(birthdayCardSubject(recipient.firstName)));
  assert.match(html, /<h1[^>]*>Happy Birthday, María José!<\/h1>/);
  assert.match(html, /<p>Enjoy your day!<\/p>/);
  assert.equal(cardEmailText(html).match(/Happy Birthday/g)?.length, 1);
  assert.match(html, /Helados Del Sur/);
  assert.doesNotMatch(html, /username|Awesome Corporation|Old sender/);
  assert.equal(birthdayRecipient({ firstName: "Alex" }, { firstName: "Jules" }).firstName, "Alex");
});

test("missing first names never substitute a username or a surname", () => {
  for (const firstName of [null, "  ", "username@example.org"]) {
    const recipient = birthdayRecipient({ firstName, lastName: "Jones" });
    const html = renderBirthdayTemplate("custom", {
      ...recipient, email: "username@example.org",
      message: "<p>Happy Birthday, <span>{{first_name}}</span>. Enjoy your day!</p>",
    });
    assert.match(html, /<h1[^>]*>Happy Birthday!<\/h1>/);
    assert.match(html, /<p>Enjoy your day!<\/p>/);
    assert.doesNotMatch(html, /username|Jones|Birthday,/);
  }
});

test("birthday emails use the live offer layout once and keep private codes out of the message", () => {
  const recipient = { recipientName: "Ana Cruz", brandName: "Oak & Bloom" };
  for (const template of PROMOTION_TEMPLATES) {
    const saved = {
      id: "gift", type: "birthday", title: "20% off at {{company_name}}", description: "A gift for {{first_name}}",
      content: '<p>Enjoy your cake!</p><script>bad()</script><img src="javascript:bad()" onerror="bad()">',
      promotionalCodes: '["CAKE20"]', termsContent: "One per person", validTo: new Date("2030-06-30T12:00:00Z"),
      metadata: writePromotionDesign({ template, accent: "#123456", timeZone: "UTC" }),
    };
    const offer = birthdayCardOffer(saved, "oak")!;
    const preview = renderCardOffer(offer, recipient, "attached");
    const email = renderBirthdayTemplate("custom", { ...recipient, offer, unsubscribeToken: "test" });
    assert.ok(email.includes(preview), template);
    assert.match(preview, /<h2 style="[^"]*font-size:20px;/, template);
    assert.doesNotMatch(preview, /font-size:(?:[3-9]\d)px/, template);
    assert.notEqual(preview, renderCardOffer(offer, recipient), template);
    assert.match(email, /A gift for Ana/);
    assert.match(email, /Oak &amp; Bloom/);
    assert.equal(email.match(/CAKE20/g)?.length, 1);
    assert.match(email, /\/p\/oak\/gift\/terms[\s\S]*Manage preferences/);
    assert.doesNotMatch(email, /bad\(\)|onerror|javascript:|__OFFER__|<script/);
    if (template !== "classic") {
      assert.ok(email.includes('data-promotion-template="' + template + '"'));
      assert.match(email, /Valid until June 30, 2030/);
    }
    const privateCodes = birthdayCardOffer({ ...saved, promotionalCodes: '["PRIVATE1","PRIVATE2"]' }, "oak");
    assert.doesNotMatch(renderBirthdayTemplate("custom", { ...recipient, offer: privateCodes }), /PRIVATE/);
  }
});
