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
  system: string, input: unknown, model: string, apiKey: string,
  { maxTokens = 6000, timeoutMs = 60000, signal, reasoningEffort, usageLabel }: {
    maxTokens?: number; timeoutMs?: number; signal?: AbortSignal;
    reasoningEffort?: "low"; usageLabel?: string;
  } = {},
): Promise<unknown> {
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
        { role: "user", content: JSON.stringify(input) },
      ],
    }),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    logProviderError(response.status, model, body, apiKey);
    let reason: any = null;
    try { reason = JSON.parse(body); } catch { /* Not every provider error is JSON. */ }
    throw new NewsletterProviderError(response.status, /expired/i.test(reason?.error?.message ?? ""));
  }
  const result = await response.json();
  // Log before validation because rejected and cut-off responses are billed too.
  if (usageLabel && result.usage) {
    console.log(`[OpenRouter] ${usageLabel} usage`, {
      model, provider: result.provider,
      inputTokens: result.usage.prompt_tokens,
      outputTokens: result.usage.completion_tokens,
      reasoningTokens: result.usage.completion_tokens_details?.reasoning_tokens,
      costUsd: result.usage.cost,
      finishReason: result.choices?.[0]?.finish_reason,
    });
  }
  // Upstream failures can arrive with HTTP 200, on the result or on the choice.
  const error = result.error ?? result.choices?.[0]?.error;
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
