// Run with node --import tsx --test tests/transactional-email-theme.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { approvalEmailHtml, verificationEmailHtml, welcomeEmailHtml } from "../shared/accountEmails";
import { birthdayRequestEmailBody, reminderEmailBody, rescheduleEmailBody, thankYouEmailBody } from "../shared/customerEmails";
import { renderEmailFrame } from "../shared/emailFrame";

const bad = `<img src=x onerror="alert(1)">`;
const appointment = {
  customerName: bad, appointmentTitle: bad, appointmentDate: "Monday, January 4", appointmentTime: "10:00 AM", location: bad,
};
const reminder = { ...appointment, confirmUrl: "https://app.test/confirm?token=a&b=1", declineUrl: "https://app.test/decline?token=a" };
const bodies = {
  reminder: reminderEmailBody({ ...reminder, duration: 45, content: `Bring ID\n${bad}` }),
  reschedule: rescheduleEmailBody({ ...appointment, status: "no_show", bookingUrl: "https://app.test/book" }),
  thankYou: thankYouEmailBody({ ...appointment, companyName: bad }),
  birthday: birthdayRequestEmailBody({ contactName: bad, tenantName: bad, profileUpdateUrl: "https://app.test/profile?token=a&b=1" }),
};

test("customer emails escape stored values and keep the tenant's font", () => {
  for (const [name, body] of Object.entries(bodies)) {
    assert.doesNotMatch(body, /<img/, name);
    assert.match(body, /&lt;img/, name);
    assert.doesNotMatch(body, /Inter Tight|linear-gradient/, name);
    // Tables without this role get data-table borders and padding from emailWrapper.
    assert.doesNotMatch(body, /<table(?![^>]*role="presentation")/, name);
    assert.match(renderEmailFrame({ companyName: "Stonehearth", fontFamily: "Georgia, serif" }, body), /font-family: Georgia, serif/);
  }
});

test("customer emails keep their links and optional rows", () => {
  assert.ok(bodies.reminder.includes(`href="https://app.test/confirm?token=a&amp;b=1"`));
  assert.ok(bodies.reminder.includes(`href="https://app.test/decline?token=a"`));
  assert.match(bodies.reminder, /45 minutes/);
  assert.match(bodies.reminder, /Bring ID<br>/);
  assert.doesNotMatch(reminderEmailBody({ ...reminder, location: undefined }), /Duration|Location|A note for you/);
  assert.ok(bodies.reschedule.includes(`href="https://app.test/book"`));
  const unsafe = rescheduleEmailBody({ ...appointment, status: "cancelled", bookingUrl: "javascript:alert(1)" });
  assert.doesNotMatch(unsafe, /javascript:/);
  assert.match(unsafe, /Please contact us/);
  assert.ok(bodies.birthday.includes(`href="https://app.test/profile?token=a&amp;b=1"`));
});

test("account emails use the Tasky layout and keep their links", () => {
  const url = "https://app.test/go?token=a";
  for (const html of [
    verificationEmailHtml(" Ana", url, "Zendwise"),
    welcomeEmailHtml(" Ana", url, "Zendwise"),
    approvalEmailHtml(url, "Zendwise", "Spring <sale>", "<p>Preview</p>"),
  ]) {
    assert.match(html, /tk-panel-pad/);
    assert.ok(html.includes(`href="${url}"`));
    assert.doesNotMatch(html, /linear-gradient|via Authentik/);
  }
  assert.match(approvalEmailHtml(url, "Zendwise", "Spring <sale>", "<p>Preview</p>"), /Spring &lt;sale&gt;[\s\S]*<p>Preview<\/p>/);
});

test("the illustrated header uses public assets without exposing the action token", async (t) => {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { ...env, FRONTEND_URL: "https://ui.example.org", BASE_URL: "https://api.example.org" };
  delete process.env.APP_NAME;
  const { accountAppName } = await import("../shared/taskyEmail");
  const { passwordResetEmailHtml, passwordResetEmailText, verificationEmailText } = await import("../shared/accountEmails");
  const url = "https://app.example.org/action?token=private-value&ref=a";
  assert.equal(accountAppName(), "ZIPP");
  for (const render of [verificationEmailHtml, passwordResetEmailHtml]) {
    const html = render(" <Avery>", url, accountAppName());
    assert.match(html, /src="https:\/\/ui.example.org\/images\/account\/zipp.png" alt="ZIPP"/);
    assert.match(html, /src="https:\/\/ui.example.org\/images\/account\/letter.png"/);
    assert.match(html, /&lt;Avery&gt;/);
    assert.equal(html.split('href="https://app.example.org/action?token=private-value&amp;ref=a"').length, 3);
    assert.doesNotMatch(html.replace(/href="[^"]*"/g, ""), /private-value/);
  }
  for (const render of [verificationEmailText, passwordResetEmailText]) {
    assert.ok(render("", url, accountAppName()).includes(url));
  }
  process.env.APP_NAME = "Acme & Co";
  const custom = welcomeEmailHtml("", url, accountAppName());
  assert.match(custom, /Acme &amp; Co/);
  assert.doesNotMatch(custom, /zipp.png|ZIPP/);
});
