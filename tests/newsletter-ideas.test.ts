import assert from "node:assert/strict";
import test from "node:test";
import { ideaRequestSchema, type IdeaKind } from "../shared/newsletterIdeas";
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
  assert.deepEqual(log.mock.calls[0].arguments, ["[OpenRouter] Suggest more usage", {
    model: "test-model", provider: "Example", inputTokens: 700, outputTokens: 3000,
    reasoningTokens: 2500, costUsd: 0.001, finishReason: "length",
  }]);
});
