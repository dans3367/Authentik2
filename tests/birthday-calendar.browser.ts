// node --import tsx --test tests/birthday-calendar.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

test("birthday calendar shows the full month, creates customers and updates existing birthdays", async t => {
  const bundle = await build({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { QueryClientProvider } from "@tanstack/react-query";
        import { queryClient } from "@/lib/queryClient";
        import { Provider } from "react-redux";
        import { store } from "@/store";
        import { setSelectedShop } from "@/store/shopSlice";
        import "@/i18n";
        import "@/components/newsletter/newsletter.css";
        import Cards from "@/pages/cards";
        import EditEmailContact from "@/pages/email-contacts/edit";
        import { AddContactDialog } from "@/components/AddContactDialog";
        import { useState } from "react";
        function Intake() {
          const [open, setOpen] = useState(false);
          return <><button onClick={() => setOpen(true)}>Open intake</button>
            <AddContactDialog open={open} onOpenChange={setOpen} /></>;
        }
        queryClient.setQueryData(["/api/shops", { limit: 100 }], { shops: [{ id: "bakery", name: "Bakery" }] });
        store.dispatch(setSelectedShop("bakery"));
        createRoot(document.querySelector("main")).render(
          <Provider store={store}><QueryClientProvider client={queryClient}>
            {location.pathname === "/cards" ? <><Cards /><Intake /></> : <EditEmailContact />}
          </QueryClientProvider></Provider>);
      `, resolveDir: process.cwd(), loader: "tsx",
    },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    alias: { "@assets": process.cwd() + "/attached_assets" },
    loader: { ".svg": "empty", ".png": "empty" }, external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const css = await postcss([tailwindcss("./tailwind.config.ts")])
    .process(await readFile("client/src/index.css", "utf8"), { from: undefined });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 940 }, timezoneId: "America/Los_Angeles" });
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date("2027-01-12T09:00:00Z"));
  const errors: Error[] = [];
  page.on("pageerror", error => errors.push(error));
  const contacts = [
    { id: "1", firstName: "Mark", lastName: "Lee", email: "mark@example.org", birthday: "1991-01-04" },
    { id: "2", firstName: "Ann", lastName: "Smith", email: "ann@example.org", birthday: "1985-01-12" },
    { id: "3", firstName: "Sue", lastName: "Jones", email: "sue@example.org", birthday: "2000-02-29" },
    { id: "4", firstName: "Jill", lastName: "Brown", email: "jill@example.org", birthday: "" },
    { id: "5", firstName: "Tom", lastName: "Fox", email: "tom@example.org", birthday: "1997-01-22" },
  ];
  const writes: any[] = [];
  const field = { id: "g", name: "customer_gender", label: "Gender", fieldType: "text" };
  const shops = new Set<string>();
  await page.route("**/*", route => {
    const req = route.request();
    const { pathname, searchParams } = new URL(req.url());
    if (req.isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: '<!doctype html><main class="newsletter-shell"></main>' });
    if (pathname.startsWith("/fonts/")) return route.fulfill({ path: "client/public" + pathname });
    if (pathname.endsWith("/get-session")) return route.fulfill({ json: {
      session: { id: "s", userId: "u", token: "t", expiresAt: "2099-01-01T00:00:00.000Z" },
      user: { id: "u", role: "Owner", tenantId: "team", email: "ava@example.org" },
    } });
    if (pathname === "/api/me/permissions") return route.fulfill({ json: { permissions: { "contacts.edit": true, "contacts.create": true } } });
    if (pathname === "/api/shops") return route.fulfill({ json: { shops: [{ id: "bakery", name: "Bakery" }] } });
    if (pathname === "/api/users/shop-preference") return route.fulfill({ json: { shopId: "bakery" } });
    if (pathname === "/api/contact-custom-fields") return route.fulfill({ json: { fields: [field] } });
    if (pathname.endsWith("/custom-fields")) {
      const value = pathname.includes("/4/") ? "Girl" : null;
      return route.fulfill({ json: { customFields: [{ ...field, value }] } });
    }
    if (pathname === "/api/birthday-calendar") {
      shops.add(req.headers()["x-shop-id"]);
      return route.fulfill({ json: { contacts: contacts.filter(c => c.birthday.slice(5, 7) === searchParams.get("month")) } });
    }
    if (pathname.startsWith("/api/email-contacts")) {
      if (req.method() === "GET" && pathname === "/api/email-contacts/4") {
        return route.fulfill({ json: { contact: { ...contacts[3], status: "active", dateOfBirth: contacts[3].birthday } } });
      }
      if (req.method() === "GET") return route.fulfill({ json: { contacts: searchParams.get("search") === "Jill" ? [contacts[3]] : [] } });
      const body = req.postDataJSON();
      writes.push(body);
      if (req.method() === "POST") {
        if (contacts.some(c => c.email === body.email)) return route.fulfill({ status: 400, json: { message: "Contact already exists" } });
        contacts.push({ ...body, id: String(contacts.length + 1), birthday: body.dateOfBirth ?? "" });
      } else {
        Object.assign(contacts.find(c => pathname.endsWith("/" + c.id))!, body);
      }
    }
    return route.fulfill({ json: {} });
  });
  async function open(path: string) {
    await page.goto("https://localhost" + path);
    await page.addStyleTag({ content: css.css });
    for (const file of bundle.outputFiles) {
      if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
      else await page.addScriptTag({ content: file.text });
    }
  }
  await open("/cards?type=birthday&tab=calendar");
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
  const dialog = page.getByRole("dialog");
  const year = dialog.getByLabel("Year");
  const gender = dialog.getByRole("combobox", { name: "Gender" });
  const save = button("Save birthday");
  const names = page.locator(".bc-person span strong");
  await button("Add Birthday").waitFor();
  await page.getByText("Tom Fox", { exact: true }).waitFor();
  assert.deepEqual(await names.allTextContents(), ["Ann Smith", "Tom Fox", "Mark Lee"]);
  assert.deepEqual([...shops], ["bakery"]);
  await button(/January 22,/).click();
  assert.equal(await year.inputValue(), "");
  assert.equal(await dialog.getByLabel("Day", { exact: true }).inputValue(), "22");
  await dialog.getByLabel(/First Name/).fill("Ana");
  await dialog.getByLabel("Last Name").fill("Lopez");
  await dialog.getByLabel(/Email Address/).fill("ana@example.org");
  await dialog.getByLabel("Phone Number").fill("5551234");
  assert.equal(await gender.inputValue(), "");
  await gender.selectOption("Female");
  await year.fill("2027");
  assert.ok(await save.isDisabled());
  await year.fill("1999");
  await save.click();
  await page.getByText("Ana Lopez", { exact: true }).waitFor();
  assert.deepEqual(writes[0], { firstName: "Ana", lastName: "Lopez", email: "ana@example.org", phoneNumber: "5551234",
    gender: "Female", dateOfBirth: "1999-01-22", skipAutoBirthdayCard: true });
  await button(/January 22,.*Tom Fox.*Ana Lopez/).waitFor();
  await button("Next month").click();
  await button(/February 28,.*Sue Jones/).waitFor();
  await button(/Sue Jones.*Edit Birthday/).click();
  assert.equal(await dialog.getByLabel("Day", { exact: true }).inputValue(), "29");
  await year.fill("1999");
  assert.ok(await save.isDisabled());
  await button("Cancel").click();
  await page.setViewportSize({ width: 375, height: 812 });
  await button(/February 3,/).click();
  assert.equal(await gender.inputValue(), "");
  await gender.selectOption("Other");
  await dialog.getByLabel(/First Name/).fill("Jill");
  await dialog.getByLabel(/Email Address/).fill("jill@example.org");
  await year.fill("1980");
  await save.click();
  await dialog.getByText(/already belongs/).waitFor();
  await page.getByRole("tab", { name: "Existing customer" }).click();
  await dialog.getByRole("searchbox").fill("Jill");
  await button(/Jill Brown/).click();
  await gender.locator("option:checked").filter({ hasText: "Girl" }).waitFor({ state: "attached" });
  await year.fill("1980");
  await save.click();
  await button(/February 3,.*Jill Brown/).waitFor();
  assert.deepEqual(writes[2], { birthday: "1980-02-03" });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button(/Jill Brown.*Edit Birthday/).click();
  await gender.selectOption("Non-binary");
  await dialog.getByLabel("Birth month").selectOption("03");
  await dialog.getByLabel("Day", { exact: true }).selectOption("15");
  await save.click();
  await button(/March 15,.*Jill Brown/).waitFor();
  assert.deepEqual(writes[3], { birthday: "1980-03-15", gender: "Non-binary" });
  await button("Previous month").click();
  await button(/February 28,.*Sue Jones/).waitFor();
  await page.getByText("Jill Brown", { exact: true }).waitFor({ state: "detached" });
  await button("Today").click();
  await button(/January 22,.*Ana Lopez/).waitFor();
  await button("Settings").click();
  await button("Calendar").click();
  assert.equal(new URL(page.url()).searchParams.get("tab"), "calendar");
  await button("Open intake").click();
  await dialog.getByLabel(/Email Address/).fill("lee@example.org");
  assert.equal(await dialog.locator("label", { hasText: "Gender" }).count(), 1);
  await gender.selectOption("Male");
  await dialog.getByRole("checkbox", { name: /Consent Acknowledgment/ }).check();
  await button("Create Contact").click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(writes[4].gender, "Male");
  await button("Open intake").click();
  assert.equal(await gender.inputValue(), "");
  await open("/contacts/edit/4");
  const editGender = page.getByRole("combobox", { name: "Gender" });
  await editGender.locator("option:checked").filter({ hasText: "Girl" }).waitFor({ state: "attached" });
  assert.equal(await page.locator("label", { hasText: "Gender" }).count(), 1);
  await editGender.selectOption("Female");
  await button("Save Changes").click();
  await page.waitForURL("**/contacts");
  assert.equal(writes[5].gender, "Female");
  assert.deepEqual(errors, []);
});
