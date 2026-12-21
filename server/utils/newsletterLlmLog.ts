export type LlmCallDetails = {
  gateway: "OpenRouter" | "Vercel AI Gateway";
  status: string;
  model: string;
  servedModel?: string;
  provider?: string;
  durationMs: number;
  inputTokens?: number;
  cachedInputTokens?: number;
  outputTokens?: number;
  reasoningTokens?: number;
  totalTokens?: number;
  costUsd?: number;
  upstreamCostUsd?: number;
  byok?: boolean;
  finishReason?: string;
  nativeFinishReason?: string;
  maxTokens?: number;
  timeoutMs?: number;
  reasoningEffort?: string;
  promptChars?: number;
  generationId?: string;
};

// One line per newsletter LLM call, successful or not. Log metadata only:
// never pass prompts, drafts, recipient data or API keys here.
export function logNewsletterLlmCall(task: string, details: LlmCallDetails) {
  const known = Object.fromEntries(Object.entries(details).filter(([, value]) => value != null));
  console.log(`[Newsletter LLM] ${task}`, known);
}
