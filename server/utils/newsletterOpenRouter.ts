import { logNewsletterLlmCall } from "./newsletterLlmLog";

// A provider 401 must never trigger the app's session-expired handling.
// Only return our own messages, never a provider response body or request.
// Provider error bodies go to the server console only.
export class NewsletterProviderError extends Error {
  readonly status: number;

  constructor(providerStatus: number, expired = false) {
    const messages: Record<number, string> = {
      401: expired
        ? "The OpenRouter API key has expired. Ask an administrator to replace it."
        : "OpenRouter rejected the API key. Ask an administrator to check it.",
      402: "The OpenRouter account needs more credits.",
      403: "OpenRouter denied this request. Check the model and account permissions.",
      404: "The configured OpenRouter model is unavailable.",
      429: "OpenRouter is busy. Wait a minute and try again.",
    };
    super(messages[providerStatus] ?? "OpenRouter couldn’t complete the request. Please try again later.");
    this.status = providerStatus === 429 ? 429 : providerStatus in messages ? 503 : 502;
  }
}

function logProviderError(status: unknown, model: string, body: string, apiKey: string) {
  console.error("[OpenRouter] Error response", {
    status, model, body: body.replaceAll(apiKey, "[redacted]").slice(0, 4000),
  });
}

export async function requestNewsletterJson(
  task: string, system: string, input: unknown, model: string, apiKey: string,
  { maxTokens = 6000, timeoutMs = 60000, signal, reasoningEffort }: {
    maxTokens?: number; timeoutMs?: number; signal?: AbortSignal; reasoningEffort?: "low";
  } = {},
): Promise<unknown> {
  const userContent = JSON.stringify(input);
  const startedAt = performance.now();
  function logCall(status: string, result?: any) {
    const usage = result?.usage;
    const choice = result?.choices?.[0];
    logNewsletterLlmCall(task, {
      gateway: "OpenRouter", status, model,
      servedModel: result?.model,
      provider: result?.provider,
      durationMs: Math.round(performance.now() - startedAt),
      inputTokens: usage?.prompt_tokens,
      cachedInputTokens: usage?.prompt_tokens_details?.cached_tokens,
      outputTokens: usage?.completion_tokens,
      reasoningTokens: usage?.completion_tokens_details?.reasoning_tokens,
      totalTokens: usage?.total_tokens,
      costUsd: usage?.cost,
      upstreamCostUsd: usage?.cost_details?.upstream_inference_cost,
      byok: usage?.is_byok,
      finishReason: choice?.finish_reason,
      nativeFinishReason: choice?.native_finish_reason,
      maxTokens, timeoutMs, reasoningEffort,
      promptChars: system.length + userContent.length,
      generationId: result?.id,
    });
  }
  // Timeouts, cancellations and dropped connections can hit the request or the body.
  function logFailure(error: unknown): never {
    logCall(error instanceof Error ? error.name : "Unknown error");
    throw error;
  }
  const timeout = AbortSignal.timeout(timeoutMs);
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      max_tokens: maxTokens,
      ...(reasoningEffort && { reasoning: { effort: reasoningEffort } }),
      messages: [
        { role: "system", content: system },
        { role: "user", content: userContent },
      ],
    }),
  }).catch(logFailure);
  if (!response.ok) {
    logCall(`HTTP ${response.status}`);
    const body = await response.text().catch(() => "");
    logProviderError(response.status, model, body, apiKey);
    let reason: any = null;
    try { reason = JSON.parse(body); } catch { /* Not every provider error is JSON. */ }
    throw new NewsletterProviderError(response.status, /expired/i.test(reason?.error?.message ?? ""));
  }
  const result = await response.json().catch(logFailure);
  // Upstream failures can arrive with HTTP 200, on the result or on the choice.
  const error = result.error ?? result.choices?.[0]?.error;
  // Log before validation because rejected and cut-off responses are billed too.
  logCall(error ? `Provider error ${error.code ?? "unknown"}` : "ok", result);
  if (error) {
    logProviderError(error.code, model, JSON.stringify(error), apiKey);
    throw new NewsletterProviderError(Number(error.code));
  }
  const choice = result.choices[0];
  if (choice.finish_reason === "length") throw new Error("Incomplete newsletter response");
  const content = choice.message?.content;
  if (typeof content !== "string") throw new Error("Missing newsletter response");
  // Some models wrap the entire response in Markdown even in JSON mode.
  const text = content.trim();
  const fenced = /^```(?:json)?([\s\S]*)```$/i.exec(text);
  return JSON.parse(fenced?.[1] ?? text);
}
