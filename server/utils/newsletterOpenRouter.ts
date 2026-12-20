// A provider 401 must never trigger the app's session-expired handling.
// Only return our own messages, never a provider response body or request.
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

export async function requestNewsletterJson(
  system: string, input: unknown, model: string, apiKey: string,
  { maxTokens = 6000, timeoutMs = 60000, signal }: {
    maxTokens?: number; timeoutMs?: number; signal?: AbortSignal;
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
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(input) },
      ],
    }),
  });
  if (!response.ok) {
    const reason = response.status === 401 ? await response.json().catch(() => null) : null;
    throw new NewsletterProviderError(response.status, /expired/i.test(reason?.error?.message ?? ""));
  }
  const result = await response.json();
  if (result.error) throw new NewsletterProviderError(Number(result.error.code));
  const choice = result.choices[0];
  if (choice.finish_reason === "length") throw new Error("Incomplete newsletter response");
  return JSON.parse(choice.message.content);
}
