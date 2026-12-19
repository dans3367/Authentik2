import assert from "node:assert/strict";
import test from "node:test";
import { cardEmailText, renderCardEmail, BACKGROUND_PRESETS } from "../shared/cardEmail";
import { renderBirthdayTemplate } from "../server/utils/birthdayCardEmail";

test("birthday themes render a fluid document with a fixed Outlook wrapper and real JPG cover", () => {
  for (const theme of ["default", "confetti", "balloons"]) {
    const html = renderBirthdayTemplate(theme, { recipientName: "Jules" });
    assert.match(html, /name="viewport" content="width=device-width/);
    assert.match(html, /\[if mso\]><table[^>]*width="600"/);
    assert.match(html, /width:100%;max-width:600px;table-layout:fixed/);
    assert.match(html, /<img src="https:\/\/images.unsplash.com\/[^"]+fm=jpg[^"]*" width="600"/);
    assert.doesNotMatch(html, /background-image:\s*url|display:\s*(grid|flex)|<script|<iframe/);
    assert.match(html, /Happy Birthday, Jules!/);
  }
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
    assert.equal(html, renderCardEmail({ ...context, ...card }));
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
  assert.match(text, /token=a%2Bb&type=customer_engagement/);
  assert.doesNotMatch(text, /<[^>]+>|@media|mso|PixelsPerInch/);
  assert.doesNotMatch(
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
