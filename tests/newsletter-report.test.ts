import assert from "node:assert/strict";
import test from "node:test";
import {
  deviceFromAgent,
  inDateRange,
  report,
  totals,
  type LibraryItem,
} from "../client/src/utils/newsletter-report";

const now = new Date(2026, 11, 18, 12);
function sent(day: number, fields: Partial<LibraryItem> = {}) {
  return {
    title: "Winter news",
    subject: "Inside",
    status: "sent",
    sentAt: new Date(2026, 11, day),
    recipientCount: 100,
    delivered: 90,
    uniqueOpenCount: 32,
    opens: 45,
    clickCount: 9,
    ...fields,
  } as LibraryItem;
}

test("combines counts before calculating rates and prefers live unique opens", () => {
  const result = totals([sent(12), sent(14, { recipientCount: 10, delivered: 10, opens: 5, clickCount: 1 })]);
  assert.deepEqual(result, {
    recipients: 110,
    delivered: 100,
    opens: 50,
    clicks: 10,
    deliveryRate: 100 / 110,
    openRate: 0.5,
    clickRate: 0.1,
  });
});

test("untracked deliveries and zero denominators do not produce made-up rates", () => {
  const result = totals([sent(8), sent(9, { delivered: undefined })]);
  assert.equal(result.deliveryRate, undefined);
  assert.equal(result.openRate, undefined);
  assert.equal(totals([sent(9, { delivered: 0 })]).clickRate, undefined);
  assert.equal(totals([]).delivered, undefined);
});

test("uses calendar days and non-overlapping previous period for sent newsletters only", () => {
  const items = [
    sent(18),
    sent(4),
    sent(5),
    sent(11),
    sent(12),
    sent(18, { status: "draft" }),
    sent(19, { status: "scheduled" }),
  ];
  const data = report(items, 7, now);
  assert.deepEqual(
    data.current.map((n) => n.sentAt?.getDate()),
    [12, 18],
  );
  assert.equal(data.previous?.recipients, 200);
  assert.equal(report(items, 0, now).current.length, 5);
  assert.equal(report(items, 0, now).previous, undefined);
});

test("keeps unknown and proxied devices separate", () => {
  assert.equal(deviceFromAgent("iPhone Mobile"), "mobile");
  assert.equal(deviceFromAgent("Android 10 Mobile"), "mobile");
  assert.equal(deviceFromAgent("iPad Mobile"), "tablet");
  assert.equal(deviceFromAgent("Windows NT 10"), "desktop");
  assert.equal(deviceFromAgent("Linux GoogleImageProxy"), "unknown");
  assert.equal(deviceFromAgent(null), "unknown");
});

test("filters by the date the library shows, including both ends of the range", () => {
  const late = sent(14, { sentAt: new Date(2026, 11, 14, 23, 59) });
  assert.ok(inDateRange(late, { from: "", to: "" }));
  assert.ok(inDateRange(late, { from: "2026-12-14", to: "2026-12-14" }));
  assert.ok(!inDateRange(late, { from: "2026-12-15", to: "" }));
  assert.ok(!inDateRange(late, { from: "", to: "2026-12-13" }));
  const scheduled = sent(1, { status: "scheduled", sentAt: null, scheduledAt: new Date(2026, 11, 28) });
  assert.ok(inDateRange(scheduled, { from: "2026-12-28", to: "" }));
  const undated = sent(1, { sentAt: null });
  assert.ok(!inDateRange(undated, { from: "2026-12-01", to: "" }));
});
