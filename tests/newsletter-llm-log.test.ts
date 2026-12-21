import assert from "node:assert/strict";
import test from "node:test";
import { generateNewsletterText } from "../server/utils/newsletterGateway";
import { requestNewsletterJson } from "../server/utils/newsletterOpenRouter";

test("failed OpenRouter calls are logged once without the prompt or key", async t => {
  const log = t.mock.method(console, "log", () => {});
  t.mock.method(console, "error", () => {});
  let respond: () => Promise<Response>;
  t.mock.method(globalThis, "fetch", () => respond());
  const cases: [() => Promise<Response>, string][] = [
    [async () => { throw new DOMException("Too slow", "TimeoutError"); }, "TimeoutError"],
    [async () => new Response("busy", { status: 429 }), "HTTP 429"],
    [async () => Response.json({ error: { code: 502, message: "Upstream" } }), "Provider error 502"],
  ];
  for (const [next, status] of cases) {
    respond = next;
    log.mock.resetCalls();
    await assert.rejects(requestNewsletterJson("Editor v3 draft", "private system", "private prompt", "test-model", "secret-key"));
    assert.equal(log.mock.callCount(), 1);
    const [label, details] = log.mock.calls[0].arguments as [string, any];
    assert.equal(label, "[Newsletter LLM] Editor v3 draft");
    assert.equal(details.status, status);
    assert.equal(details.model, "test-model");
    assert.doesNotMatch(JSON.stringify(details), /private|secret-key/);
  }
});

test("AI Gateway calls log the routed provider, tokens and cost without content", async t => {
  const previous = process.env.VITE_AI_GATEWAY_API_KEY;
  process.env.VITE_AI_GATEWAY_API_KEY = "secret-key";
  t.after(() => {
    if (previous === undefined) delete process.env.VITE_AI_GATEWAY_API_KEY;
    else process.env.VITE_AI_GATEWAY_API_KEY = previous;
  });
  const log = t.mock.method(console, "log", () => {});
  let authorization: string | null = null;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    authorization = new Headers(init.headers).get("authorization");
    return Response.json({
      content: [{ type: "text", text: "private translation" }],
      finishReason: "stop",
      usage: { inputTokens: 40, outputTokens: 10, totalTokens: 50 },
      warnings: [],
      providerMetadata: { gateway: { routing: { finalProvider: "vertex" }, cost: "0.00002", generationId: "gen_1" } },
    });
  });
  assert.equal(await generateNewsletterText("Translate subject en → es", "google/gemini-2.5-flash-lite", "private subject"), "private translation");
  assert.equal(authorization, "Bearer secret-key");
  assert.equal(log.mock.callCount(), 1);
  const [label, { durationMs, ...details }] = log.mock.calls[0].arguments as [string, any];
  assert.equal(label, "[Newsletter LLM] Translate subject en → es");
  assert.ok(durationMs >= 0);
  assert.deepEqual(details, {
    gateway: "Vercel AI Gateway", status: "ok", model: "google/gemini-2.5-flash-lite",
    servedModel: "google/gemini-2.5-flash-lite", provider: "vertex", promptChars: 15,
    inputTokens: 40, outputTokens: 10, totalTokens: 50, costUsd: 0.00002,
    finishReason: "stop", generationId: "gen_1",
  });
});
