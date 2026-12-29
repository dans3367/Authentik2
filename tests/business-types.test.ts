import assert from "node:assert/strict";
import test from "node:test";
import { businessGroups, normalizeBusinessType, specificBusinessType, usesBookings } from "../shared/businessTypes";
import { businessTypeSchema } from "../shared/companySchemas";

test("all business types are distinct, valid and use their group's terminology", () => {
  const seen = new Set();
  for (const group of businessGroups) {
    for (const name of group.types) {
      assert.equal(businessTypeSchema.parse(name), name);
      const key = normalizeBusinessType(name);
      assert.ok(key && !seen.has(key), name);
      seen.add(key);
      assert.equal(usesBookings(name), group.bookings, name);
    }
  }
});

test("unclassified companies get generic newsletter suggestions", () => {
  assert.equal(specificBusinessType("Other"), null);
  assert.equal(specificBusinessType("  Other services  "), "Other services");
});

test("scheduling uses the company type, including common custom descriptions", () => {
  for (const name of ["Restaurant", "  CAFÉ ", "Cafe", "Italian restaurant", "Restaurante", "Car rental", "Hotel", "Yoga studio", "Donut shop"]) {
    assert.equal(usesBookings(name), true, name);
  }
  for (const name of ["Tire shop", "Tire place", "Restaurant equipment repair", "Dentist", "Eyebrow threading", "Other", "", null, undefined]) {
    assert.equal(usesBookings(name), false, String(name));
  }
});
