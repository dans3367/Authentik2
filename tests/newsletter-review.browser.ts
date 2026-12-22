// node --import tsx --test tests/newsletter-review.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("Employee wizard submits for review, sends approved audiences unchanged and fails closed", async t => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { store } from "@/store";
      import "@/i18n";
      import { queryClient } from "@/lib/queryClient";
      import { Route } from "wouter";
      import NewsletterViewPage from "@/pages/newsletter/view";
      import { SendNewsletterWizardModal } from "@/components/SendNewsletterWizardModal";
      const approved = location.search === "?approved";
      createRoot(document.querySelector("main")).render(
        <Provider store={store}><QueryClientProvider client={queryClient}>
          <Route path="/newsletters/:id" component={NewsletterViewPage} />
          <Route path="/newsletter"><SendNewsletterWizardModal isOpen onClose={() => {}} newsletterId="draft" newsletterTitle="Weekly news"
            newsletterReviewStatus={approved ? "approved" : "pending"} savedAudience={approved}
            initialRecipientType={approved ? "selected" : undefined} initialSelectedContactIds={approved ? ["a"] : []} /></Route>
        </QueryClientProvider></Provider>);
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    alias: { "@assets": process.cwd() + "/attached_assets" },
    loader: { ".svg": "empty", ".png": "empty" }, external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const scenario of ["required", "approved", "disabled", "unavailable", "reviewer", "author"]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    const errors: Error[] = [];
    page.on("pageerror", error => errors.push(error));
    const writes: string[] = [];
    const reviewer = scenario === "reviewer";
    const detail = reviewer || scenario === "author";
    const user = { id: reviewer ? "manager" : "employee", role: reviewer ? "Manager" : "Employee", tenantId: "team", email: "employee@example.test" };
    await page.route("**/*", async route => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (req.isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: "<!doctype html><main></main>" });
      if (path.endsWith("/get-session")) return route.fulfill({ json: {
        session: { id: "s", userId: user.id, token: "t", expiresAt: "2099-01-01T00:00:00.000Z" }, user,
      } });
      if (path === "/api/me/permissions") return route.fulfill({ json: { permissions: {
        "newsletters.create": true, "newsletters.view": true, "newsletters.send": true,
      } } });
      if (path === "/api/newsletters/review-status") return route.fulfill({
        status: scenario === "unavailable" ? 503 : 200, json: { enabled: scenario !== "disabled", isReviewer: reviewer },
      });
      if (path === "/api/newsletters/send-confirmation-status") return route.fulfill({ json: { required: false } });
      if (path === "/api/segment-lists") return route.fulfill({ json: { lists: [
        { id: "list", name: "Readers", type: "selected", selectedContactIds: ["a"], contactCount: 1 },
      ] } });
      if (detail && path === "/api/newsletters/draft") return route.fulfill({ json: { newsletter: {
        id: "draft", title: "Weekly news", subject: "Updates", content: "<p>Welcome!</p>", userId: "employee",
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), status: "pending_review",
        reviewStatus: "pending", reviewerId: "manager", requiresReviewerApproval: true, recipientType: "all",
      } } });
      if (path.endsWith("/task-status")) return route.fulfill({ json: { taskStatuses: [{ taskType: "analytics", status: "pending" }] } });
      if (path === "/api/shops") return route.fulfill({ json: { shops: [] } });
      if (path === "/api/newsletters/tracking") return route.fulfill({ json: null });
      if (path.endsWith("/moderation-check")) return route.fulfill({ json: { passed: true } });
      if (["POST", "PUT"].includes(req.method())) writes.push(req.method() + " " + path);
      return route.fulfill({ json: {} });
    });
    await page.goto(detail ? "http://localhost/newsletters/draft?reviewer=true" : "http://localhost/newsletter?" + scenario);
    for (const file of outputFiles) {
      if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
      if (file.path.endsWith(".js")) await page.addScriptTag({ content: file.text });
    }
    if (detail) {
      const code = page.getByTestId("input-approval-code");
      if (reviewer) {
        await code.fill("123456");
        const request = page.waitForRequest(r => r.url().endsWith("/approve-and-send"));
        await page.getByTestId("button-approve-and-send").click();
        assert.deepEqual((await request).postDataJSON(), { approvalCode: "123456" });
      } else {
        await page.getByTestId("button-recall-review").waitFor();
        assert.equal(await code.count(), 0);
        assert.equal(await page.getByTestId("button-send-now").count(), 0);
      }
      assert.deepEqual(errors, []);
      await page.close();
      continue;
    }
    if (scenario !== "approved") {
      await page.getByTestId("segment-list-list").click();
      await page.getByTestId("button-continue-wizard").click();
    }
    const action = page.getByTestId("button-send-now");
    if (scenario === "unavailable") {
      await page.getByText(/Could not verify sending requirements/).waitFor();
      assert.equal(await action.count(), 0);
      assert.equal(await page.getByTestId("button-schedule-send").count(), 0);
      assert.deepEqual(writes, []);
    } else {
      await action.waitFor();
      const review = scenario === "required";
      if (review) assert.match(await action.innerText(), /submit for review/i);
      assert.equal(await page.getByTestId("button-schedule-send").isVisible(), !review);
      const target = "/api/newsletters/draft/" + (review ? "submit-for-review" : "send");
      const sent = page.waitForResponse(response => response.url().endsWith(target));
      await action.click();
      await sent;
      assert.deepEqual(writes, [...(scenario === "approved" ? [] : ["PUT /api/newsletters/draft"]), "POST " + target]);
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
});
