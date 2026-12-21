import { Router } from 'express';
import { v3GenerationSchema, v3StreamType } from '@shared/newsletterV3';
import { generateNewsletterV3, type DraftProgress } from '../utils/newsletterV3';
import { generationSchema, photoRetrySchema } from '@shared/newsletterV2';
import { generateNewsletter, resolveNewsletterPhotos } from '../utils/newsletterV2';
import { NewsletterProviderError } from '../utils/newsletterOpenRouter';
import { NewsletterDestinationError } from '../utils/newsletterLinks';
import { safeV1Document } from '../utils/newsletterV1';
import { editWithOpenRouter } from '../utils/newsletterV1Edits';
import { createRateLimiter } from '../middleware/security';
import { z } from 'zod';
import { authenticateToken, requireTenant, requirePermission, getEffectivePermissions } from '../middleware/auth-middleware';
import type { ShopFilteredRequest } from '../middleware/shop-filter';
import { ideaRequestSchema } from '@shared/newsletterIdeas';
import { newsletterIdeaContext } from '../services/newsletterIdeaContext';
import { localDate, suggestNewsletterIdeas } from '../utils/newsletterIdeas';
import { unsplashProvider } from '../services/imageProviders';

const router = Router();

/**
 * Log an error without letting util.inspect crash on it.
 * AI SDK v5 errors can contain getters, streams, or circular refs that
 * throw inside Node's default console.error formatting.
 */
function logSafe(label: string, error: unknown): void {
  const e = error as any;
  const safe = {
    name: e?.name,
    message: e?.message,
    code: e?.code,
    status: e?.status ?? e?.statusCode,
    cause: e?.cause?.message,
  };
  try {
    console.error(label, safe);
    if (e?.stack) console.error(e.stack);
  } catch {
    console.error(label, e?.message || '(unloggable error)');
  }
}

const editorAiLimit = createRateLimiter({ name: "newsletter-v1-ai", perUser: true, windowMs: 60_000, max: 12 });

router.post('/editor-v3/ideas', authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, async (req: ShopFilteredRequest, res) => {
  const input = ideaRequestSchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: "Check the suggestion request." });
  const { VITE_OPEN_ROUTER: apiKey, NEWSLETTER_V1_MODEL: model } = process.env;
  if (!apiKey || !model) return res.status(503).json({ message: "Suggestions need OpenRouter configuration." });
  const controller = new AbortController();
  res.on("close", () => { if (!res.writableEnded) controller.abort(); });
  try {
    const { tenantId, role } = req.user!;
    const permissions = await getEffectivePermissions(role, tenantId);
    const context = await newsletterIdeaContext(tenantId, req.shopId ?? null, permissions);
    const { timeZone, exclude } = input.data;
    const result = await suggestNewsletterIdeas(context, localDate(timeZone), exclude, model, apiKey, controller.signal);
    if (!controller.signal.aborted) res.set("Cache-Control", "no-store").json(result);
  } catch (error) {
    if (controller.signal.aborted) return;
    if (error instanceof NewsletterProviderError) return res.status(error.status).json({ message: error.message });
    console.error("[Editor v3] Suggestions failed", error instanceof Error ? error.name : "Unknown error");
    res.status(502).json({ message: "Couldn’t get five new ideas. Please try again." });
  }
});

router.post('/editor-v2/photos', authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, async (req, res) => {
  const input = photoRetrySchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: "Check the draft and photo searches." });
  try {
    res.json(await resolveNewsletterPhotos(input.data));
  } catch {
    res.status(502).json({ message: "Couldn’t retrieve photos. Try again later." });
  }
});

function registerDraftEditor<T>(
  version: string, schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  generate: (input: T, model: string, apiKey: string, progress?: DraftProgress) => Promise<unknown>,
) {
  router.post(`/editor-${version}`, authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, async (req, res) => {
    const input = schema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ message: "Check your draft and instructions." });
    const { VITE_OPEN_ROUTER: apiKey, NEWSLETTER_V1_MODEL: model } = process.env;
    if (!apiKey || !model) return res.status(503).json({ message: `Editor ${version} needs OpenRouter configuration.` });
    // Only opt-in clients receive progress. Preserve the JSON endpoint and
    // HTTP errors for existing clients and failures before the first event.
    const streaming = version === "v3" && req.get("Accept") === v3StreamType;
    const controller = new AbortController();
    if (streaming) res.on("close", () => {
      if (!res.writableEnded) controller.abort();
    });
    function fail(status: number, message: string) {
      if (res.headersSent) return res.end(JSON.stringify({ message }) + "\n");
      return res.status(status).json({ message });
    }
    try {
      const draft = await generate(input.data, model, apiKey, streaming ? {
        signal: controller.signal,
        report(stage) {
          if (!res.headersSent) res.set({
            "Content-Type": v3StreamType, "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no",
          });
          res.write(JSON.stringify({ stage }) + "\n");
        },
      } : undefined);
      if (controller.signal.aborted) return;
      if (streaming) res.end(JSON.stringify({ draft }) + "\n");
      else res.json(draft);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof NewsletterProviderError) {
        return fail(error.status, error.message);
      }
      if (error instanceof NewsletterDestinationError) {
        return fail(502, "The AI used a link that wasn’t in your instructions or draft. Try again with the exact URL.");
      }
      logSafe(`[Editor ${version}] Generation failed`, error);
      if (error instanceof Error && error.name === "TimeoutError") {
        return fail(504, "OpenRouter took too long to respond. Please try again.");
      }
      fail(502, "Couldn’t get a valid draft from OpenRouter. Try again or adjust your instructions.");
    }
  });
}

registerDraftEditor("v2", generationSchema, generateNewsletter);
registerDraftEditor("v3", v3GenerationSchema, generateNewsletterV3);

router.post('/editor-v1', authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, async (req, res) => {
  const input = z.object({
    document: safeV1Document,
    prompt: z.string().trim().min(3).max(2000),
  }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: "Check the prompt and block settings." });
  const apiKey = process.env.VITE_OPEN_ROUTER;
  const model = process.env.NEWSLETTER_V1_MODEL;
  if (!apiKey || !model) return res.status(503).json({ message: "Editor v1 needs OpenRouter configuration." });
  const { document, prompt } = input.data;
  try {
    res.json({ document: await editWithOpenRouter(document, prompt, model, apiKey) });
  } catch (error) {
    if (error instanceof NewsletterProviderError) {
      return res.status(error.status).json({ message: error.message });
    }
    logSafe('[Editor v1] Generation failed', error);
    res.status(502).json({ message: "Could not apply those changes. Try a more specific request." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Direct Unsplash search (replaces client-side VITE_ACCESS_KEY usage)
// ─────────────────────────────────────────────────────────────────────────────

router.get('/unsplash-search', authenticateToken, requireTenant, async (req: any, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const perPage = Math.max(1, Math.min(Number(req.query.per_page ?? 12), 30));

    if (!q) {
      return res.status(400).json({ success: false, error: 'Query "q" is required' });
    }

    if (!unsplashProvider.isConfigured()) {
      return res.status(500).json({ success: false, error: 'Unsplash is not configured' });
    }

    const results = await unsplashProvider.search(q, perPage);
    res.json({ success: true, results });
  } catch (error: any) {
    logSafe('unsplash-search error:', error);
    res.status(500).json({ success: false, error: error?.message || 'Unsplash search failed' });
  }
});

export default router;
