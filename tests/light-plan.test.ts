import assert from "node:assert/strict";
import test from "node:test";
import { lightPlanApiBlock, lightPlanPageBlock } from "../shared/planFeatures";
import { nextYearlyDate } from "../server/utils/yearlyDate";

test("Light blocks newsletters, AI and everything else it does not include", () => {
  for (const [method, url, feature] of [
    ["GET", "/api/newsletters", "Newsletters"],
    ["POST", "/api/newsletters/ai/generate", "Newsletters"],
    ["POST", "/api/ai/generate-birthday-message", "AI tools"],
    ["POST", "/api/email-compose/send", "One-time emails"],
    ["POST", "/api/email/send", "One-time emails"],
    ["POST", "/api/email-contacts/c1/send-email", "One-time emails"],
    ["POST", "/api/email-contacts/c1/schedule", "One-time emails"],
    ["PUT", "/api/email-contacts/c1/scheduled/run_1", "One-time emails"],
    ["GET", "/api/promotions?page=1", "Promotions"],
    ["POST", "/api/loyalty/checkout", "Promotions"],
    ["GET", "/api/custom-cards", "Holiday e-cards"],
    ["POST", "/api/forms", "Forms"],
    ["GET", "/api/appointments", "Appointments"],
    ["GET", "/api/segment-lists/stats", "Segmentation"],
  ]) assert.equal(lightPlanApiBlock(method, url), feature, `${method} ${url}`);
});

test("Light cannot be bypassed with a different case or a trailing slash", () => {
  assert.equal(lightPlanApiBlock("POST", "/API/Ai/improve-text/"), "AI tools");
  assert.equal(lightPlanApiBlock("post", "/api/email-contacts/c1/Schedule/?x=1"), "One-time emails");
});

test("Light keeps contacts, birthdays, yearly contact and account pages", () => {
  for (const [method, url] of [
    ["GET", "/api/email-contacts?limit=10"],
    ["POST", "/api/email-contacts"],
    ["PUT", "/api/email-contacts/c1"],
    ["POST", "/api/email-contacts/send-birthday-card"],
    ["PUT", "/api/birthday-settings"],
    ["POST", "/api/birthday-invitation/c1"],
    ["POST", "/api/email-contacts/c1/yearly"],
    ["DELETE", "/api/email-contacts/c1/yearly/y1"],
    ["GET", "/api/email-contacts/c1/scheduled"],
    ["DELETE", "/api/email-contacts/c1/scheduled/run_1"],
    ["GET", "/api/master-email-design"],
    ["GET", "/api/email-lists"],
    ["GET", "/api/subscription/plans"],
    ["GET", "/api/account-usage"],
  ]) assert.equal(lightPlanApiBlock(method, url), null, `${method} ${url}`);

  for (const page of ["/", "/dashboard", "/contacts", "/contacts/view/c1/schedule", "/cards", "/management", "/subscribe"]) {
    assert.equal(lightPlanPageBlock(page), null, page);
  }
  assert.equal(lightPlanPageBlock("/promotion-campaigns/create/p1"), "Promotions");
  assert.equal(lightPlanPageBlock("/promotions"), "Promotions");
  assert.equal(lightPlanPageBlock("/loyalty"), "Promotions");
  assert.equal(lightPlanPageBlock("/newsletter/create/n1"), "Newsletters");
  assert.equal(lightPlanPageBlock("/forms?category=intake"), "Forms");
});

const yearly = (month: number, day: number, time = "09:00", timezone = "America/Chicago") => ({ month, day, time, timezone });

test("a yearly date comes round this year, or next year once it has passed", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  assert.equal(nextYearlyDate(yearly(12, 25), now).toISOString(), "2026-12-25T15:00:00.000Z");
  assert.equal(nextYearlyDate(yearly(5, 3), now).toISOString(), "2027-05-03T14:00:00.000Z");
});

test("a yearly date moves on a full year right after it is sent", () => {
  const sent = new Date("2027-05-03T14:00:00Z");
  assert.equal(nextYearlyDate(yearly(5, 3), sent).toISOString(), "2028-05-03T14:00:00.000Z");
});

test("the local date decides the year, not the UTC one", () => {
  // Already 2027 in UTC, still Dec 31 in Chicago
  const now = new Date("2027-01-01T02:00:00Z");
  assert.equal(nextYearlyDate(yearly(12, 31, "21:00"), now).toISOString(), "2027-01-01T03:00:00.000Z");
});

test("Feb 29 is sent on Feb 28 outside leap years", () => {
  const leap = yearly(2, 29, "09:00", "UTC");
  assert.equal(nextYearlyDate(leap, new Date("2026-12-20T00:00:00Z")).toISOString(), "2027-02-28T09:00:00.000Z");
  assert.equal(nextYearlyDate(leap, new Date("2027-03-01T00:00:00Z")).toISOString(), "2028-02-29T09:00:00.000Z");
});
