import assert from "node:assert/strict";
import test from "node:test";
import { newsletterAiConfig, newsletterAiProvider } from "../server/utils/newsletterAiProvider";
import { suggestNewsletterIdeas } from "../server/utils/newsletterIdeas";
import { NewsletterProviderError, requestNewsletterJson } from "../server/utils/newsletterOpenRouter";

function setEnv(t: test.TestContext, values: Record<string, string | undefined>) {
  for (const [name, value] of Object.entries(values)) {
    const previous = process.env[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
}

const keys = {
  VITE_OPEN_ROUTER: "openrouter-key", VITE_AI_GATEWAY_API_KEY: "vercel-key", AI_GATEWAY_API_KEY: "wrong-key", NEWSLETTER_V1_MODEL: "mistralai/mistral-5-nano",
};

test("the same model setting reaches whichever provider is selected", async t => {
  t.mock.method(console, "log", () => {});
  const requests: { url: string; key: string | null; body: any }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    requests.push({ url, key: new Headers(init.headers).get("authorization"), body: JSON.parse(String(init.body)) });
    return Response.json({ choices: [{ message: { content: '{"ok":true}' } }] });
  });
  for (const [setting, url, key, model] of [
    [undefined, "https://openrouter.ai/api/v1/chat/completions", "openrouter-key", "mistralai/mistral-5-nano"],
    ["openrouter", "https://openrouter.ai/api/v1/chat/completions", "openrouter-key", "mistralai/mistral-5-nano"],
    [" Vercel ", "https://ai-gateway.vercel.sh/v1/chat/completions", "vercel-key", "mistral/mistral-5-nano"],
  ] as const) {
    setEnv(t, { ...keys, NEWSLETTER_AI_PROVIDER: setting });
    const ai = newsletterAiConfig();
    assert.ok(ai.ready);
    assert.deepEqual(await requestNewsletterJson("Test", "system", {}, ai.model, ai.apiKey, { reasoningEffort: "low" }), { ok: true });
    const { body, ...request } = requests.pop()!;
    assert.deepEqual(request, { url, key: `Bearer ${key}` });
    assert.equal(body.model, model);
    assert.deepEqual(body.response_format, { type: "json_object" });
    assert.deepEqual(body.reasoning, { effort: "low" });
  }
});

test("both V3 suggestion types use one fast request without changing draft or Vercel settings", async t => {
  const log = t.mock.method(console, "log", () => {});
  const model = "qwen/qwen4-35b-a3b";
  const requests: any[] = [];
  let kind: "promotion" | "newsletter" = "promotion";
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    const ideas = Array.from({ length: 5 }, (_, i) => ({
      kind, title: "Bread " + i, hook: "Local bakers", prompt: "Write about our sourdough.",
    }));
    return Response.json({ choices: [{ message: { content: JSON.stringify({ ideas }) } }] });
  });
  setEnv(t, { NEWSLETTER_AI_PROVIDER: "openrouter" });
  for (kind of ["promotion", "newsletter"] as const) {
    await suggestNewsletterIdeas({ audience: [] }, kind, "2026-12-23", [], model, "key");
    assert.equal(requests.length, 1);
    const request = requests.pop();
    assert.equal(request.model, model);
    assert.deepEqual(request.provider, { sort: "throughput" });
    assert.deepEqual(request.reasoning, { effort: "none" });
    assert.equal((log.mock.calls.at(-1)!.arguments[1] as any).reasoningEffort, "none");
  }

  await requestNewsletterJson("Editor v3 draft", "system", {}, model, "key");
  const draft = requests.pop();
  assert.equal(draft.provider, undefined);
  assert.equal(draft.reasoning, undefined);

  setEnv(t, { NEWSLETTER_AI_PROVIDER: "vercel" });
  await suggestNewsletterIdeas({ audience: [] }, kind, "2026-12-23", [], model, "key");
  const vercel = requests.pop();
  assert.equal(vercel.provider, undefined);
  assert.deepEqual(vercel.reasoning, { effort: "low" });
});

test("only authors that Vercel names differently are converted", t => {
  setEnv(t, { NEWSLETTER_AI_PROVIDER: "vercel" });
  const { modelId } = newsletterAiProvider();
  assert.equal(modelId("openai/gpt-6.1-terra"), "openai/gpt-6.1-terra");
  assert.equal(modelId("qwen/qwen4-35b-a3b"), "alibaba/qwen4-35b-a3b");
  assert.equal(modelId("mistral/mistral-5-nano"), "mistral/mistral-5-nano");
});

test("missing or mistyped settings name what is needed", t => {
  t.mock.method(console, "error", () => {});
  setEnv(t, { ...keys, NEWSLETTER_AI_PROVIDER: "vercel", VITE_AI_GATEWAY_API_KEY: undefined });
  assert.deepEqual(newsletterAiConfig(), { ready: false, needs: "Vercel AI Gateway configuration" });
  setEnv(t, { NEWSLETTER_AI_PROVIDER: "versal" });
  assert.deepEqual(newsletterAiConfig(), { ready: false, needs: "a valid AI provider setting" });
});

test("Vercel errors and logs name Vercel and keep the key out", async t => {
  setEnv(t, { ...keys, NEWSLETTER_AI_PROVIDER: "vercel" });
  const log = t.mock.method(console, "log", () => {});
  const errors = t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => Response.json(
    { error: { message: "Authentication failed for vercel-key", type: "authentication_error" } }, { status: 401 }));
  await assert.rejects(requestNewsletterJson("Test", "system", {}, "mistralai/mistral-5-nano", "vercel-key"), error => {
    assert.ok(error instanceof NewsletterProviderError);
    assert.equal(error.status, 503);
    assert.match(error.message, /^Vercel AI Gateway rejected the API key/);
    return true;
  });
  const details = log.mock.calls[0].arguments[1] as any;
  assert.equal(details.gateway, "Vercel AI Gateway");
  assert.equal(details.model, "mistral/mistral-5-nano");
  assert.doesNotMatch(JSON.stringify(errors.mock.calls[0].arguments), /vercel-key/);
});
