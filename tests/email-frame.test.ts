// Run with node --import tsx --test tests/email-frame.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { addEmailUnsubscribe, inkOn, renderEmailFrame } from "../shared/emailFrame";

const design = { companyName: "Stonehearth Bread", primaryColor: "#3B82F6", footerText: "© 2026 Stonehearth Bread" };

test("a new account's email shows its initial and name without a logo", () => {
  const html = renderEmailFrame(design, "<p>Hi</p>");
  assert.match(html, />S<\/td>/);
  assert.match(html, /email-hero-title[^>]*>Stonehearth Bread</);
  assert.match(html, /<p>Hi<\/p>/);
});

test("keeps the places where senders insert reactions and unsubscribe links", () => {
  for (const footerText of [design.footerText, ""]) {
    const html = renderEmailFrame({ ...design, footerText, showCompanyName: "false" }, "<p>Hi</p>");
    assert.equal(html.split("<!-- Footer -->").length, 2);
    assert.match(html, /<\/div>\n  <\/body>/);
  }
});

test("the unsubscribe link lands under the card, and survives an unwrapped email", () => {
  const url = "https://example.com/u?token=a$1&type=marketing";
  const html = addEmailUnsubscribe(renderEmailFrame(design, "<p>Hi</p>"), url);
  assert.equal(html.split("token=a$1&amp;type=marketing").length, 2);
  assert.ok(html.indexOf("Unsubscribe") > html.indexOf("<!-- Footer -->"));
  assert.ok(html.indexOf("Unsubscribe") < html.indexOf("</body>"));
  assert.match(addEmailUnsubscribe("<p>Hi</p>", url), /^<p>Hi<\/p>.*Unsubscribe/s);
});

test("honors the header settings", () => {
  const logo = renderEmailFrame({ ...design, logoUrl: "https://cdn.test/a.png", logoSize: "large", logoAlignment: "right" }, "");
  assert.match(logo, /max-height: 128px/);
  assert.match(logo, /text-align: right; background-color: #3b82f6/);
  const banner = renderEmailFrame({ ...design, headerMode: "banner", bannerUrl: "https://cdn.test/b.png" }, "");
  assert.match(banner, /src="https:\/\/cdn\.test\/b\.png"/);
  const hidden = renderEmailFrame({ ...design, showCompanyName: "false", footerText: "" }, "");
  assert.doesNotMatch(hidden, /Stonehearth/);
  const social = renderEmailFrame({ ...design, socialLinks: '{"instagram":"https://instagram.com/x","facebook":"javascript:alert(1)"}' }, "");
  assert.match(social, />Instagram</);
  assert.doesNotMatch(social, /javascript:/);
});

test("stored values can't inject markup or styles", () => {
  const html = renderEmailFrame({
    companyName: '<img src=x onerror="1">', primaryColor: "red;background:url(//x)", fontFamily: "x;} body{}",
    logoUrl: "javascript:alert(1)", headerText: "<script>", footerText: "<b>",
  }, "", { bodyBackgroundColor: '"><script>' });
  assert.doesNotMatch(html, /<script>|<img|url\(|<b>|javascript:/);
});

test("text on light brand colors switches to dark ink", () => {
  assert.equal(inkOn("#3b82f6"), "#ffffff");
  assert.equal(inkOn("#FACC15"), "#0f172a");
  assert.equal(inkOn("#ffffff"), "#0f172a");
});
