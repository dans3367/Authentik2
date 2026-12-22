import { requestStarters, runInitialSetupWorker } from '../workers/InitialSetupWorker';
import { Router } from 'express';
import { v3GenerationSchema, v3StreamType } from '@shared/newsletterV3';
import { generateNewsletterV3, type DraftProgress } from '../utils/newsletterV3';
import { generationSchema, photoRetrySchema } from '@shared/newsletterV2';
import { generateNewsletter, resolveNewsletterPhotos } from '../utils/newsletterV2';
import { newsletterAiConfig } from '../utils/newsletterAiProvider';
import { NewsletterProviderError } from '../utils/newsletterOpenRouter';
import { NewsletterDestinationError } from '../utils/newsletterLinks';
import { safeV1Document } from '../utils/newsletterV1';
import { editWithOpenRouter } from '../utils/newsletterV1Edits';
import { createRateLimiter } from '../middleware/security';
import { z } from 'zod';
import { authenticateToken, requireTenant, requirePermission, getEffectivePermissions } from '../middleware/auth-middleware';
import type { ShopFilteredRequest } from '../middleware/shop-filter';
import { ideaFavoriteSchema, ideaHistoryQuerySchema, ideaRequestSchema } from '@shared/newsletterIdeas';
import { listIdeaBatches, recentIdeaTitles, saveIdeaBatch, setIdeaFavorite } from '../services/newsletterIdeaHistory';
import { editorContext } from "../services/editorContext";
import type { ContentLanguage } from "@shared/contentLanguages";
import { newsletterIdeaContext } from '../services/newsletterIdeaContext';
import { localDate, suggestNewsletterIdeas } from '../utils/newsletterIdeas';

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

router.post('/starters', authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, async (req: ShopFilteredRequest, res) => {
  const { tenantId, id } = req.user!;
  try {
    const result = await requestStarters(tenantId, id, req.shopId);
    if (result === "unavailable") return res.status(503).json({ message: "Newsletter generation is unavailable right now." });
    if (result === "onboarding") return res.status(409).json({ message: "Finish setting up your company first." });
    if (result === "shop") return res.status(400).json({ message: "Choose an active shop." });
    if (result === "busy") return res.status(409).json({ message: "Another shop is already generating newsletters." });
    if (result === "exists") return res.status(409).json({ message: "Your first newsletter already exists." });
    runInitialSetupWorker();
    res.status(202).json({ status: "working" });
  } catch (error) {
    logSafe("[Starter newsletters]", error);
    res.status(500).json({ message: "Couldn’t start your newsletters. Please try again." });
  }
});

router.get('/editor-v3/ideas', authenticateToken, requireTenant, requirePermission('newsletters.create'), async (req: ShopFilteredRequest, res) => {
  const input = ideaHistoryQuerySchema.safeParse(req.query);
  if (!input.success) return res.status(400).json({ message: "Check the history request." });
  const { tenantId, id: userId } = req.user!;
  const { kind, before } = input.data;
  try {
    const page = await listIdeaBatches({ tenantId, userId, shopId: req.shopId ?? null, kind }, before);
    res.set("Cache-Control", "no-store").json(page);
  } catch (error) {
    logSafe("[Editor v3] Idea history failed", error);
    res.status(500).json({ message: "Couldn’t load past ideas." });
  }
});

router.patch('/editor-v3/ideas/favorite', authenticateToken, requireTenant, requirePermission('newsletters.create'), async (req: ShopFilteredRequest, res) => {
  const input = ideaFavoriteSchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: "Check the selected suggestion." });
  const { tenantId, id: userId } = req.user!;
  const { batchId, index, favorite } = input.data;
  try {
    const saved = await setIdeaFavorite({ tenantId, userId, shopId: req.shopId ?? null }, batchId, index, favorite);
    if (!saved) return res.status(404).json({ message: "Suggestion not found." });
    res.json({ favorite });
  } catch (error) {
    logSafe("[Editor v3] Favorite update failed", error);
    res.status(500).json({ message: "Couldn’t update this favorite." });
  }
});

router.post('/editor-v3/ideas', authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, async (req: ShopFilteredRequest, res) => {
  const input = ideaRequestSchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: "Check the suggestion request." });
  const ai = newsletterAiConfig();
  if (!ai.ready) return res.status(503).json({ message: `Suggestions need ${ai.needs}.` });
  const controller = new AbortController();
  res.on("close", () => { if (!res.writableEnded) controller.abort(); });
  try {
    const { tenantId, id: userId, role } = req.user!;
    const { kind, brief, timeZone, exclude } = input.data;
    const scope = { tenantId, userId, shopId: req.shopId ?? null, kind };
    const permissions = await getEffectivePermissions(role, tenantId);
    const [context, recent] = await Promise.all([
      newsletterIdeaContext(tenantId, scope.shopId, permissions), recentIdeaTitles(scope),
    ]);
    if (!context) return res.status(400).json({ message: "Check the selected shop." });
    const titles = [...new Set([...exclude, ...recent])].slice(0, 53);
    const result = await suggestNewsletterIdeas({ ...context, brief }, kind, localDate(timeZone), titles, ai.model, ai.apiKey, controller.signal);
    if (controller.signal.aborted) return;
    const saved = await saveIdeaBatch(scope, result.ideas);
    res.set("Cache-Control", "no-store").json(saved);
  } catch (error) {
    if (controller.signal.aborted) return;
    if (error instanceof NewsletterProviderError) return res.status(error.status).json({ message: error.message });
    // Plain errors carry our own fixed messages. Others can quote model output or queries, so log only the name.
    console.error("[Editor v3] Suggestions failed", error instanceof Error
      ? error.constructor === Error ? error.message : error.name : "Unknown error");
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
  generate: (input: T & { language: ContentLanguage }, model: string, apiKey: string, progress?: DraftProgress) => Promise<unknown>,
) {
  router.post(`/editor-${version}`, authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, async (req: ShopFilteredRequest, res) => {
    const input = schema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ message: "Check your draft and instructions." });
    const ai = newsletterAiConfig();
    if (!ai.ready) return res.status(503).json({ message: `Editor ${version} needs ${ai.needs}.` });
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
      const context = await editorContext(req.user!.tenantId, req.shopId);
      if (!context) return fail(400, "Check the selected shop.");
      const draft = await generate({ ...input.data, language: context.language }, ai.model, ai.apiKey, streaming ? {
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
        return fail(504, `${ai.name} took too long to respond. Please try again.`);
      }
      fail(502, `Couldn’t get a valid draft from ${ai.name}. Try again or adjust your instructions.`);
    }
  });
}

registerDraftEditor("v2", generationSchema, generateNewsletter);
registerDraftEditor("v3", v3GenerationSchema, generateNewsletterV3);

router.post('/editor-v1', authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, async (req: ShopFilteredRequest, res) => {
  const input = z.object({
    document: safeV1Document,
    prompt: z.string().trim().min(3).max(2000),
  }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: "Check the prompt and block settings." });
  const ai = newsletterAiConfig();
  if (!ai.ready) return res.status(503).json({ message: `Editor v1 needs ${ai.needs}.` });
  const { document, prompt } = input.data;
  try {
    const context = await editorContext(req.user!.tenantId, req.shopId);
    if (!context) return res.status(400).json({ message: "Check the selected shop." });
    res.json({ document: await editWithOpenRouter(document, prompt, ai.model, ai.apiKey, context.language) });
  } catch (error) {
    if (error instanceof NewsletterProviderError) {
      return res.status(error.status).json({ message: error.message });
    }
    logSafe('[Editor v1] Generation failed', error);
    res.status(502).json({ message: "Could not apply those changes. Try a more specific request." });
  }
});

export default router;
