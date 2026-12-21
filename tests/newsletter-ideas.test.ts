import assert from "node:assert/strict";
import test from "node:test";
import { ideaBatchSchema, ideaBriefLimit, ideaFavoriteSchema, ideaHistoryQuerySchema, ideaHistorySchema, ideaRequestSchema, type IdeaKind } from "../shared/newsletterIdeas";
import { audienceSignals, localDate, suggestNewsletterIdeas } from "../server/utils/newsletterIdeas";

test("ideas use the local calendar at the year boundary and accept no client audience or tenant", () => {
  const now = new Date("2027-01-01T05:00:00Z");
  assert.equal(localDate("America/Los_Angeles", now), "2026-12-31");
  assert.equal(localDate("Australia/Sydney", now), "2027-01-01");
  assert.equal(localDate("not-a-zone", now), "2027-01-01");
  assert.equal(ideaRequestSchema.safeParse({ kind: "newsletter", tenantId: "another", audience: ["VIP"] }).success, false);
  assert.equal(ideaRequestSchema.safeParse({ kind: "promotion", exclude: Array(54).fill("Same") }).success, false);
});

test("ideas require a single newsletter or promotion choice", () => {
  for (const kind of ["newsletter", "promotion"]) {
    assert.deepEqual(ideaRequestSchema.parse({ kind }), { kind, exclude: [] });
  }
  for (const kind of [undefined, "both", ["newsletter", "promotion"]]) {
    assert.equal(ideaRequestSchema.safeParse({ kind }).success, false);
  }
});

test("campaign details are optional, trimmed and bounded", () => {
  const kind = "promotion";
  assert.equal(ideaRequestSchema.parse({ kind, brief: "  \n " }).brief, undefined);
  assert.equal(ideaRequestSchema.parse({ kind, brief: "  Friday\n20% off  " }).brief, "Friday\n20% off");
  assert.equal(ideaRequestSchema.parse({ kind, brief: "x".repeat(ideaBriefLimit) }).brief?.length, ideaBriefLimit);
  for (const brief of ["x".repeat(ideaBriefLimit + 1), { audience: ["VIP"] }, 123, null]) {
    assert.equal(ideaRequestSchema.safeParse({ kind, brief }).success, false);
  }
});

test("each kind uses the campaign brief as data and allows five angles on one occasion", async t => {
  const context = { businessType: "Bakery", audience: ["local customers"] };
  for (const [kind, brief] of [
    ["newsletter", "Meet our sourdough baker. Invite readers to send questions."],
    ["promotion", "20% off rye bread on Friday with code RYE. In store only."],
  ] as const) {
    const ideas = Array.from({ length: 5 }, (_, i) => ({
      kind, title: "Bread " + i, hook: "For local readers", prompt: brief,
    }));
    const fetch = t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
      const { messages, max_tokens } = JSON.parse(String(init.body));
      assert.equal(max_tokens, 6000);
      assert.deepEqual(JSON.parse(messages[1].content), { ...context, brief, today: "2026-12-21", exclude: [] });
      const system = messages[0].content;
      assert.ok(!system.includes(brief));
      assert.match(system, /all five ideas on the owner's brief/);
      assert.match(system, kind === "newsletter" ? /requested story/ : /prices, codes, dates, discounts and restrictions/);
      assert.doesNotMatch(system, /Limit any one occasion|next 30 days/);
      return Response.json({ choices: [{ message: { content: JSON.stringify({ ideas }) } }] });
    });
    assert.deepEqual(await suggestNewsletterIdeas({ ...context, brief }, kind, "2026-12-21", [], "test", "test"), { ideas });
    fetch.mock.restore();
  }
});

test("idea history requires a valid cursor, timestamp and five matching ideas per set", () => {
  const kind = "promotion";
  assert.deepEqual(ideaHistoryQuerySchema.parse({ kind, before: "35" }), { kind, before: 35 });
  for (const before of ["-1", "0", "5.2", "later"]) {
    assert.equal(ideaHistoryQuerySchema.safeParse({ kind, before }).success, false);
  }
  const ideas = Array.from({ length: 5 }, (_, index) => ({
    kind, title: "Offer " + index, hook: "First visit", prompt: "Invite readers to visit our bakery.",
  }));
  const saved = { id: 12, createdAt: "2026-12-20T08:30:00.000Z", ideas };
  const history = { batches: [saved], hasMore: false };
  assert.deepEqual(ideaHistorySchema(kind).parse(history), history);
  assert.equal(ideaHistorySchema("newsletter").safeParse(history).success, false);
  for (const invalid of [{ createdAt: "today" }, { ideas: ideas.slice(1) }]) {
    assert.equal(ideaHistorySchema(kind).safeParse({ ...history, batches: [{ ...saved, ...invalid }] }).success, false);
  }
});

test("only users can favorite an individual suggestion within a saved batch", () => {
  const change = { batchId: 12, index: 4, favorite: true };
  assert.deepEqual(ideaFavoriteSchema.parse(change), change);
  for (const invalid of [{ batchId: 0 }, { index: -1 }, { index: 5 }, { index: 1.5 }, { favorite: "false" }, { userId: "other" }]) {
    assert.equal(ideaFavoriteSchema.safeParse({ ...change, ...invalid }).success, false);
  }
  const kind = "newsletter";
  const ideas = Array.from({ length: 5 }, (_, i) => ({
    kind, title: "Tip " + i, hook: "A baking tip", prompt: "Share a tip for baking bread.", favorite: i === 3,
  }));
  assert.ok(!("favorite" in ideaBatchSchema(kind).parse({ ideas }).ideas[3]));
  const history = { batches: [{ id: 1, createdAt: "2026-12-20T08:30:00.000Z", ideas }], hasMore: false };
  assert.deepEqual(ideaHistorySchema("favorites").parse(history), history);
  assert.equal(ideaRequestSchema.safeParse({ kind: "favorites" }).success, false);
});

test("small audiences and unrecognized tag names do not produce audience claims", () => {
  assert.deepEqual(audienceSignals({ total: 2, recent: 2, engaged: 1, unopened: 1 }, ["private"]), []);
  assert.deepEqual(audienceSignals({ total: 50, recent: 5, engaged: 12, unopened: 29 }, ["Families", "Family", "returning", "private"]), [
    "frequent email readers", "readers with several emails and no recorded opens", "regular or loyalty customers", "families",
  ]);
});

test("generation sends business, time and broad signals and rejects incomplete, duplicate and recycled ideas", async t => {
  const context = {
    businessType: "Donut shop", region: "oceania", language: "en",
    audience: audienceSignals({ total: 10, recent: 4, engaged: 1, unopened: 1 }, ["VIP - private label"]),
  };
  const good = Array.from({ length: 5 }, (_, index) => ({
    title: "Original " + index, kind: "newsletter",
    hook: "Help commuters save time", prompt: "Write an invitation to pre-order a mixed dozen.",
  }));
  const promotions = good.map(i => ({ ...i, kind: "promotion" }));
  let ideas = good;
  let system = "";
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { messages } = JSON.parse(String(init.body));
    system = messages[0].content;
    const input = JSON.parse(messages[1].content);
    assert.deepEqual(input, { ...context, today: "2026-12-21", exclude: ["Winter specials"] });
    assert.doesNotMatch(messages[1].content, /private label|total|emailsOpened/i);
    return Response.json({ choices: [{ message: { content: JSON.stringify({ ideas }) } }] });
  });
  const run = (kind: IdeaKind = "newsletter") => suggestNewsletterIdeas(context, kind, "2026-12-21", ["Winter specials"], "test", "test");
  assert.deepEqual(await run(), { ideas: good });
  assert.match(system, /"kind":"newsletter"/);
  ideas = promotions;
  assert.deepEqual(await run("promotion"), { ideas: promotions });
  assert.match(system, /"kind":"promotion"/);
  for (ideas of [good.slice(1), [...good, good[0]], promotions, [promotions[0], ...good.slice(1)],
    [good[1], ...good.slice(1)], [{ ...good[0], title: "WINTER specials!" }, ...good.slice(1)]]) {
    await assert.rejects(run);
  }
});

test("suggestions ask for low reasoning and log usage without content, even when cut off", async t => {
  let body: any;
  const log = t.mock.method(console, "log", () => {});
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    body = JSON.parse(String(init.body));
    return Response.json({
      provider: "Example",
      choices: [{ finish_reason: "length", message: { content: "private draft" } }],
      usage: { prompt_tokens: 700, completion_tokens: 3000, cost: 0.001, completion_tokens_details: { reasoning_tokens: 2500 } },
    });
  });
  await assert.rejects(suggestNewsletterIdeas({ businessType: "Donut shop", audience: [] }, "newsletter", "2026-12-21", [], "test-model", "secret-key"),
    /Incomplete newsletter response/);
  assert.deepEqual(body.reasoning, { effort: "low" });
  assert.equal(log.mock.callCount(), 1);
  const [label, { durationMs, promptChars, ...details }] = log.mock.calls[0].arguments as [string, any];
  assert.equal(label, "[Newsletter LLM] Suggest newsletter ideas");
  assert.ok(durationMs >= 0 && promptChars > 0);
  assert.deepEqual(details, {
    gateway: "OpenRouter", status: "ok", model: "test-model", provider: "Example",
    inputTokens: 700, outputTokens: 3000, reasoningTokens: 2500, costUsd: 0.001, finishReason: "length",
    maxTokens: 6000, timeoutMs: 45000, reasoningEffort: "low",
  });
});
