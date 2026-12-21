import { createGateway } from "ai";

export const AI_GATEWAY_KEY_VARIABLE = "VITE_AI_GATEWAY_API_KEY";

/** The Vercel AI Gateway key, or undefined when it isn't configured. */
export function aiGatewayApiKey() {
  return process.env[AI_GATEWAY_KEY_VARIABLE]?.trim() || undefined;
}

/**
 * A model served through the Vercel AI Gateway. Pass this to the AI SDK instead of a
 * plain model string, which would make the SDK read AI_GATEWAY_API_KEY.
 */
export function aiGatewayModel(model: string) {
  const apiKey = aiGatewayApiKey();
  // Without a key the SDK would silently fall back to AI_GATEWAY_API_KEY.
  if (!apiKey) throw new Error(`${AI_GATEWAY_KEY_VARIABLE} is not configured`);
  return createGateway({ apiKey })(model);
}
