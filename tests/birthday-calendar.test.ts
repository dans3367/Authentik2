// node --import tsx --test tests/birthday-calendar.test.ts
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { getTableColumns, getTableName } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import express from "express";

test("birthday calendar uses all matching shop contacts and saves real birth dates without changing email choices", async t => {
  process.env.DATABASE_URL = "postgres://nobody@127.0.0.1:1/none";
  process.env.BETTER_AUTH_SECRET = randomUUID() + randomUUID();
  process.env.NODE_ENV = "test";
  process.env.APP_URL = "https://authentik.example.test";
  const schema = await import("../shared/schema");
  const { emailContacts, tenants, betterAuthUser, companies, activityLogs } = schema;
  const { db } = await import("../server/db");
  const { R2_CONFIG } = await import("../server/config/r2");
  R2_CONFIG.isConfigured = false;
  const { auth } = await import("../server/auth");
  const { birthdayRoutes } = await import("../server/routes/email/birthdayRoutes");
  const { contactRoutes } = await import("../server/routes/email/contactRoutes");
  const { emailDesignRoutes } = await import("../server/routes/email/emailDesignRoutes");
  const { filterByShop } = await import("../server/middleware/shop-filter");
  const memory = new PGlite();
  t.after(() => memory.close());
  const local = drizzle(memory, { schema });
  for (const table of [emailContacts, tenants, betterAuthUser, companies, activityLogs, schema.emailLists,
    schema.contactListMemberships, schema.contactTags, schema.contactTagAssignments,
    schema.contactCustomFields, schema.contactCustomFieldValues]) {
    const columns = Object.values(getTableColumns(table)).map(column =>
      `"${column.name}" ${column.getSQLType()}${column.name === "id" ? " PRIMARY KEY DEFAULT gen_random_uuid()::text" : ""}`);
    await memory.exec(`CREATE TABLE "${getTableName(table)}" (${columns.join(", ")})`);
  }
  for (const method of ["select", "insert", "update", "transaction"] as const) (db as any)[method] = local[method].bind(local);
  (db as any).query = local.query;
  const tenantId = randomUUID(), shopId = randomUUID();
  await local.insert(tenants).values({ id: tenantId, name: "Test", slug: "test", isActive: true });
  await local.insert(betterAuthUser).values({ id: "owner", tenantId, role: "Owner", isActive: true, name: "Owner", email: "owner@example.org" });
  t.mock.method(auth.api, "getSession", async () => ({ session: { id: "s" }, user: { id: "owner", email: "owner@example.org" } }));
  const app = express();
  app.use("/api", express.json(), filterByShop, contactRoutes, birthdayRoutes, emailDesignRoutes);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const request = (path: string, method = "GET", body?: object) => fetch(`http://127.0.0.1:${address.port}/api/${path}`, {
    method, headers: { "Content-Type": "application/json", "x-shop-id": shopId }, body: JSON.stringify(body),
  });
  const month = async (number: string) => {
    const res = await request("birthday-calendar?month=" + number);
    assert.equal(res.status, 200);
    return (await res.json()).contacts;
  };
  const contact = { tenantId, shopId, dateOfBirth: "2000-02-29", email: "customer@example.org" };
  await local.insert(emailContacts).values([
    { ...contact, id: "leap", birthdayEmailEnabled: false, prefBirthdays: false },
    { ...contact, shopId: randomUUID() },
    { ...contact, tenantId: randomUUID() },
    { ...contact, birthday: "1975-11-23" },
    ...Array.from({ length: 205 }, (_, i) => ({ ...contact, email: i + "@example.org", birthday: "1985-01-02" })),
  ]);
  assert.equal((await request("birthday-calendar?month=13")).status, 400);
  assert.equal((await month("01")).length, 205);
  assert.deepEqual(await month("02"), [{ id: "leap", email: contact.email, firstName: null, lastName: null, birthday: "2000-02-29" }]);
  await local.insert(schema.contactCustomFields).values({ tenantId: randomUUID(), id: "other", name: "gender", label: "Gender" });
  const create = { firstName: "Ana", email: "ana@example.org", gender: "Female", dateOfBirth: "1992-07-14", skipAutoBirthdayCard: true };
  assert.equal((await request("email-contacts", "POST", { ...create, gender: "invalid" })).status, 400);
  assert.equal((await request("email-contacts", "POST", create)).status, 201);
  const [ana] = await month("07");
  assert.equal(ana.firstName, "Ana");
  const gender = async (id: string) => {
    const { customFields } = await (await request(`email-contacts/${id}/custom-fields`)).json();
    assert.equal(customFields.length, 1);
    assert.equal(customFields[0].tenantId, tenantId);
    assert.equal(customFields[0].name, "gender");
    return customFields[0].value;
  };
  assert.equal(await gender(ana.id), "Female");
  const { birthdayThemesFor } = await import("../server/utils/birthdaySendSettings");
  assert.match((await birthdayThemesFor(tenantId, null)("age-seniors", ana.id)).imageUrl!, /age-seniors-women\.jpg$/);
  const search = await request("email-contacts?search=Ana");
  assert.equal((await search.json()).contacts[0].birthday, create.dateOfBirth);
  const edit = (body: object) => request("email-contacts/leap", "PUT", body);
  assert.equal((await edit({ birthday: "1999-02-29" })).status, 400);
  const updated = await (await edit({ birthday: "1999-03-01", gender: "Male" })).json();
  assert.equal(updated.dateOfBirth, "1999-03-01");
  assert.equal(updated.prefBirthdays, false);
  assert.equal(updated.birthdayEmailEnabled, false);
  assert.deepEqual(await month("02"), []);
  assert.equal((await month("03"))[0].id, "leap");
  await edit({ dateOfBirth: "1999-04-05" });
  assert.equal(await gender("leap"), "Male");
  assert.equal((await edit({ gender: "invalid" })).status, 400);
  await edit({ gender: "Non-binary" });
  assert.equal(await gender("leap"), "Non-binary");
  await edit({ gender: null });
  assert.equal(await gender("leap"), null);
  assert.equal(await gender(ana.id), "Female");
  assert.deepEqual(await month("03"), []);
  assert.equal((await month("04"))[0].birthday, "1999-04-05");
  await edit({ dateOfBirth: null });
  assert.deepEqual(await month("04"), []);
});
