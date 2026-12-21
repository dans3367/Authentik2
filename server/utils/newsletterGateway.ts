import { generateText } from "ai";
import { aiGatewayModel } from "./aiGateway";
import { logNewsletterLlmCall } from "./newsletterLlmLog";

/** Run a newsletter prompt through the Vercel AI Gateway and log the call. */
export async function generateNewsletterText(task: string, model: string, prompt: string, system?: string): Promise<string> {
  const startedAt = performance.now();
  const call = () => ({
    gateway: "Vercel AI Gateway" as const, model, promptChars: prompt.length + (system?.length ?? 0),
    durationMs: Math.round(performance.now() - startedAt),
  });
  let result;
  try {
    result = await generateText({ model: aiGatewayModel(model), system, prompt });
  } catch (error) {
    logNewsletterLlmCall(task, { ...call(), status: error instanceof Error ? error.name : "Unknown error" });
    throw error;
  }
  const { usage, response, finishReason } = result;
  // The gateway's metadata is untyped and reports cost as a string.
  const gateway = result.providerMetadata?.gateway as any;
  logNewsletterLlmCall(task, {
    ...call(), status: "ok",
    servedModel: response.modelId,
    provider: gateway?.routing?.finalProvider,
    inputTokens: usage.inputTokens,
    cachedInputTokens: usage.cachedInputTokens,
    outputTokens: usage.outputTokens,
    reasoningTokens: usage.reasoningTokens,
    totalTokens: usage.totalTokens,
    costUsd: gateway?.cost == null ? undefined : Number(gateway.cost),
    finishReason,
    generationId: gateway?.generationId,
  });
  return result.text;
}
