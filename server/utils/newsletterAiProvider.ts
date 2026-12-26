import { AI_GATEWAY_KEY_VARIABLE } from "./aiGateway";

// Both providers accept OpenAI-style chat and image generation requests.
const providers = {
  openrouter: {
    name: "OpenRouter",
    url: "https://openrouter.ai/api/v1/chat/completions",
    imagesUrl: "https://openrouter.ai/api/v1/images/generations",
    keyVariable: "VITE_OPEN_ROUTER",
  },
  vercel: {
    name: "Vercel AI Gateway",
    url: "https://ai-gateway.vercel.sh/v1/chat/completions",
    imagesUrl: "https://ai-gateway.vercel.sh/v1/images/generations",
    keyVariable: AI_GATEWAY_KEY_VARIABLE,
  },
} as const;

// Newsletter model settings use OpenRouter's IDs. Vercel lists some of the same
// models under a different author name.
const vercelAuthors: Record<string, string> = {
  "meta-llama": "meta",
  mistralai: "mistral",
  qwen: "alibaba",
  "x-ai": "spacexai",
  "z-ai": "zai",
};

/** The provider chosen by NEWSLETTER_AI_PROVIDER. Defaults to OpenRouter. */
export function newsletterAiProvider() {
  const id = process.env.NEWSLETTER_AI_PROVIDER?.trim().toLowerCase() || "openrouter";
  if (id !== "openrouter" && id !== "vercel") {
    throw new Error('NEWSLETTER_AI_PROVIDER must be "openrouter" or "vercel"');
  }
  return {
    ...providers[id],
    modelId(model: string) {
      if (id === "openrouter") return model;
      if (model === "meta/muse-image-2") return "meta/muse-image-2.0";
      const [author, ...rest] = model.split("/");
      return [Object.hasOwn(vercelAuthors, author) ? vercelAuthors[author] : author, ...rest].join("/");
    },
  };
}

/** Settings for a newsletter AI request, or the reason they can't be used. */
export function newsletterAiConfig(model = process.env.NEWSLETTER_V1_MODEL):
  { ready: true; name: string; model: string; apiKey: string } | { ready: false; needs: string } {
  let provider;
  try {
    provider = newsletterAiProvider();
  } catch (error) {
    console.error("[Newsletter AI]", (error as Error).message);
    return { ready: false, needs: "a valid AI provider setting" };
  }
  const apiKey = process.env[provider.keyVariable]?.trim();
  if (!apiKey || !model) return { ready: false, needs: `${provider.name} configuration` };
  return { ready: true, name: provider.name, model, apiKey };
}
