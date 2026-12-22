import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { registerSchema } from "../shared/schema";
import { tasks } from "@trigger.dev/sdk/v3";

test("registration trims pasted details and catches server length limits before submitting", () => {
  const password = randomUUID() + "Ae1!";
  const data = { email: " signup@example.com ", companyName: " Test Coffee ", firstName: " Test ",
    lastName: " Owner ", password, confirmPassword: password };
  const parsed = registerSchema.parse(data);
  assert.equal(parsed.email, "signup@example.com");
  assert.equal(parsed.companyName, "Test Coffee");
  assert.equal(parsed.password, password);
  assert.equal(registerSchema.safeParse({ ...data, companyName: "x".repeat(201) }).success, false);
  const long = password.repeat(4);
  assert.equal(registerSchema.safeParse({ ...data, password: long, confirmPassword: long }).success, false);
});

// Exercise the actual Better Auth handler against empty tables, with email delivery intercepted.
test("a new signup stores the company, creates a session and queues verification once", {
  skip: !process.env.TEST_SIGNUP_DATABASE_URL,
}, async t => {
  const url = new URL(process.env.TEST_SIGNUP_DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  const schema = "signup_test_" + randomUUID().replaceAll("-", "");
  url.searchParams.set("search_path", schema);
  process.env.DATABASE_URL = url.href;
  process.env.NODE_ENV = "development";
  process.env.BASE_URL = "http://localhost:5002";
  process.env.BETTER_AUTH_SECRET = randomUUID();
  delete process.env.TRIGGER_SECRET_KEY;
  const send = t.mock.method(tasks, "trigger", async () => ({ id: "test-run" }));
  const { pool } = await import("../server/db");
  const { auth } = await import("../server/auth");
  t.after(async () => {
    await pool`drop schema if exists ${pool(schema)} cascade`;
    await pool.end();
  });
  await pool`create schema ${pool(schema)}`;
  assert.equal((await pool`select current_schema() as name`)[0].name, schema);
  for (const table of ["better_auth_user", "better_auth_session", "better_auth_account", "better_auth_verification", "trigger_tasks"]) {
    await pool`create table ${pool(table)} (like public.${pool(table)} including defaults including indexes)`;
  }
  const input = {
    email: "registration@example.com", name: "Test Owner",
    password: randomUUID() + "Ae1!", pendingCompanyName: "Test Coffee",
  };
  const signup = (origin: string, overrides: Partial<typeof input> = {}) => auth.handler(new Request(origin + "/api/auth/sign-up/email", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ ...input, ...overrides }),
  }));
  for (const [overrides, code] of [
    [{ password: "Example12345" }, "PASSWORD_REQUIREMENTS"],
    [{ password: "Example1!" }, "PASSWORD_TOO_SHORT"],
    [{ password: input.password.repeat(4) }, "PASSWORD_TOO_LONG"],
    [{ pendingCompanyName: "a".repeat(201) }, "COMPANY_NAME_TOO_LONG"],
  ] as const) {
    const invalid = await signup("http://localhost:5002", overrides);
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).code, code);
  }
  assert.equal(send.mock.callCount(), 0);
  assert.equal((await pool`select id from better_auth_user`).length, 0);
  const response = await signup("http://localhost:5002");
  if (!response.ok) assert.fail(`Signup failed with ${response.status} ${(await response.json()).code}`);
  assert.ok(response.headers.get("set-cookie"));
  const [user] = await pool`select first_name, pending_company_name, email_verified, last_verification_email_sent from better_auth_user`;
  assert.equal(user.pending_company_name, input.pendingCompanyName);
  assert.equal(user.first_name, "Test");
  assert.equal(user.email_verified, false);
  assert.ok(user.last_verification_email_sent);
  assert.equal((await pool`select id from better_auth_account`).length, 1);
  assert.equal((await pool`select id from better_auth_session`).length, 1);
  // A rejected signup must not run the hook on the previous account.
  await pool`update better_auth_user set first_name = null`;
  const duplicate = await signup("http://localhost:5002");
  assert.equal(duplicate.status, 422);
  assert.equal((await duplicate.json()).code, "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL");
  assert.equal((await pool`select first_name from better_auth_user`)[0].first_name, null);
  assert.equal(send.mock.callCount(), 1);
});
