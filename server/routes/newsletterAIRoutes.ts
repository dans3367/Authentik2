import { ImageQuotaError } from '../services/imageStorage';
import { startDrafts } from './starterDrafts';
import { Router } from 'express';
import multer from 'multer';
import { pictureRequest, promoDescription, promoFormat, promoImageBytes, promoImageLimit, promoImageTypes } from '@shared/aiPromo';
import { generateNewsletterImages, promoImageModel, promoReference } from '../utils/newsletterImages';
import { planPromoEdit } from '../utils/promoEditPlan';
import { v3GenerationSchema, v3StreamType } from '@shared/newsletterV3';
import { generateNewsletterV3, type DraftProgress } from '../utils/newsletterV3';
import { generationSchema, photoRetrySchema } from '@shared/newsletterV2';
import { generateNewsletter, resolveNewsletterPhotos } from '../utils/newsletterV2';
import { newsletterAiConfig } from '../utils/newsletterAiProvider';
import { NewsletterProviderError } from '../utils/newsletterOpenRouter';
import { safeV1Document } from '../utils/newsletterV1';
import { promotionCopyRequest } from '@shared/promotionRevision';
import { promotionHtmlRequest, revisePromotionHtml } from '../utils/promotionHtml';
import { revisePromotionCopy } from '../utils/promotionCopy';
import { editWithOpenRouter } from '../utils/newsletterV1Edits';
import { createRateLimiter } from '../middleware/security';
import { z } from 'zod';
import { authenticateToken, requireTenant, requirePermission, requestPermissions } from '../middleware/auth-middleware';
import type { ShopFilteredRequest } from '../middleware/shop-filter';
import { ideaFavoriteSchema, ideaHistoryQuerySchema, ideaRequestSchema } from '@shared/newsletterIdeas';
import { listIdeaBatches, recentIdeaTitles, saveIdeaBatch, setIdeaFavorite } from '../services/newsletterIdeaHistory';
import { downloadGeneratedImage, imageLibraryScope, type ImageLibraryScope } from "../services/newsletterImageLibrary";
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

router.post('/starters', authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, startDrafts("newsletter"));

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
    const { tenantId, id: userId } = req.user!;
    const { kind, brief, timeZone, exclude } = input.data;
    const scope = { tenantId, userId, shopId: req.shopId ?? null, kind };
    const permissions = await requestPermissions(req);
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

router.post('/editor-v2/photos', authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, async (req: ShopFilteredRequest, res) => {
  const input = photoRetrySchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: "Check the draft and photo searches." });
  try {
    res.json(await resolveNewsletterPhotos(input.data, req.user!.tenantId));
  } catch (error) {
    if (error instanceof ImageQuotaError) return error.respond(res);
    res.status(502).json({ message: "Couldn’t retrieve photos. Try again later." });
  }
});

function registerDraftEditor<T>(
  version: string, schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  generate: (input: T & { language: ContentLanguage; businessType?: string; imageLibrary?: ImageLibraryScope }, model: string, apiKey: string, progress?: DraftProgress) => Promise<unknown>,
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
      const draft = await generate({
        ...input.data, language: context.language,
        imageLibrary: imageLibraryScope(req),
        ...(version === "v3" && { businessType: context.company?.businessType?.trim() || undefined }),
      }, ai.model, ai.apiKey, streaming ? {
        signal: controller.signal,
        images(images) {
          res.write(JSON.stringify({ images }) + "\n");
        },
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
      if (error instanceof ImageQuotaError) return fail(413, error.message);
      if (error instanceof NewsletterProviderError) {
        return fail(error.status, error.message);
      }
      logSafe(`[Editor ${version}] Generation failed`, error);
      if (error instanceof Error && error.name === "TimeoutError") {
        return fail(504, `${ai.name} took too long to respond. Please try again.`);
      }
      fail(502, `Couldn’t get a valid draft from ${ai.name}. Try again or adjust your instructions.`);
    }
  });
}

registerDraftEditor("manual-v2", promotionHtmlRequest, revisePromotionHtml);
registerDraftEditor("v2", generationSchema, generateNewsletter);
registerDraftEditor("v3", v3GenerationSchema, generateNewsletterV3);

const promoUpload = multer({
  limits: { files: promoImageLimit, fileSize: promoImageBytes, fields: 3, fieldSize: 8192 },
}).array("images", promoImageLimit);

router.post(['/editor-v1/promo', '/promo'], authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit,
  (req, res, next) => promoUpload(req, res, error => {
    if (error) return res.status(400).json({ message: `Upload up to ${promoImageLimit} images, each 5 MB or smaller.` });
    next();
  }),
  async (req: ShopFilteredRequest, res) => {
    const format = promoFormat.optional().safeParse(req.body?.format);
    if (!format.success) return res.status(400).json({ message: "Choose a valid promo format." });
    const source = req.body?.sourceImage;
    const files = Array.isArray(req.files) ? req.files : [];
    const revision = source !== undefined;
    if (revision && (typeof source !== "string" || !source || !format.data)) {
      return res.status(400).json({ message: "Choose one saved image to edit." });
    }
    const description = promoDescription.safeParse(req.body?.description);
    if (!description.success) return res.status(400).json({ message: "Describe your promotion in 3 to 2,000 characters." });
    const ai = newsletterAiConfig(promoImageModel);
    if (!ai.ready) return res.status(503).json({ message: `AI Promo needs ${ai.needs}.` });
    const controller = new AbortController();
    const { signal } = controller;
    res.on("close", () => { if (!res.writableEnded) controller.abort(); });
    try {
      const context = await editorContext(req.user!.tenantId, req.shopId);
      if (!context) return res.status(400).json({ message: "Check the selected shop." });
      const scope = imageLibraryScope(req);
      const references: string[] = [];
      if (revision) {
        // Resolve the filename within this author's shop. Never fetch a URL from the brief.
        const image = await downloadGeneratedImage(scope, source);
        if (signal.aborted) return;
        if (!image) return res.status(404).json({ message: "Image unavailable. Choose another image from your library." });
        references.push(`data:${image.contentType};base64,` + image.data.toString("base64"));
      }
      for (const file of files) {
        if (signal.aborted) return;
        const reference = promoImageTypes.includes(file.mimetype) && await promoReference(file.buffer).catch(() => null);
        if (!reference) return res.status(400).json({ message: "Choose valid JPEG, PNG or WebP images up to 32 megapixels." });
        references.push(reference);
      }
      const plan = revision && format.data
        ? await planPromoEdit(description.data, references[0], format.data, context.language, signal, references.slice(1)) : undefined;
      if (signal.aborted) return;
      const { photos, unchanged } = await generateNewsletterImages([{
        slot: 0, query: description.data, promo: { references, language: context.language, format: format.data, revision, plan },
      }], scope, ai.apiKey, { signal });
      if (signal.aborted) return;
      if (unchanged) return res.status(422).json({
        message: "The result looked the same, so no copy was saved. Try New design or describe a specific change.",
      });
      if (!photos.length) return res.status(502).json({ message: "Couldn’t generate the promo. Try again or adjust your description." });
      res.json({ src: photos[0].src });
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ImageQuotaError) return error.respond(res);
      if (revision && error instanceof Error && error.name === "NoSuchKey") {
        return res.status(404).json({ message: "Image unavailable. Choose another image from your library." });
      }
      console.error("[AI Promo]", error instanceof Error ? error.name : "Unknown error");
      res.status(500).json({ message: "Couldn’t create the promo. Try again later." });
    }
  });

// A regular image for the Generated tab. It joins the same library as promos and draft images.
router.post('/image', authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, async (req: ShopFilteredRequest, res) => {
  const input = pictureRequest.safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: "Describe your image in 3 to 2,000 characters." });
  const ai = newsletterAiConfig(promoImageModel);
  if (!ai.ready) return res.status(503).json({ message: `Image generation needs ${ai.needs}.` });
  const controller = new AbortController();
  const { signal } = controller;
  res.on("close", () => { if (!res.writableEnded) controller.abort(); });
  try {
    const { description, format } = input.data;
    const { photos } = await generateNewsletterImages([{ slot: 0, query: description, picture: { format } }],
      imageLibraryScope(req), ai.apiKey, { signal });
    if (signal.aborted) return;
    if (!photos.length) return res.status(502).json({ message: "Couldn’t generate the image. Try again or adjust your description." });
    res.json({ src: photos[0].src });
  } catch (error) {
    if (signal.aborted) return;
    if (error instanceof ImageQuotaError) return error.respond(res);
    console.error("[Generated image]", error instanceof Error ? error.name : "Unknown error");
    res.status(500).json({ message: "Couldn’t create the image. Try again later." });
  }
});

router.post('/editor-v1', authenticateToken, requireTenant, requirePermission('newsletters.create'), editorAiLimit, async (req: ShopFilteredRequest, res) => {
  const input = z.union([promotionCopyRequest, z.object({
    document: safeV1Document,
    promotion: z.boolean().optional(),
    prompt: z.string().trim().min(3).max(2000),
  })]).safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: "Check the prompt and block settings." });
  const ai = newsletterAiConfig();
  if (!ai.ready) return res.status(503).json({ message: `Editor v1 needs ${ai.needs}.` });
  try {
    const context = await editorContext(req.user!.tenantId, req.shopId);
    if (!context) return res.status(400).json({ message: "Check the selected shop." });
    if ("fields" in input.data) {
      return res.json(await revisePromotionCopy({ ...input.data, language: context.language }, ai.model, ai.apiKey));
    }
    const { document, prompt, promotion } = input.data;
    res.json({ document: await editWithOpenRouter(document, prompt, ai.model, ai.apiKey, context.language, promotion) });
  } catch (error) {
    if (error instanceof NewsletterProviderError) {
      return res.status(error.status).json({ message: error.message });
    }
    logSafe('[Editor v1] Generation failed', error);
    res.status(502).json({ message: "Could not apply those changes. Try a more specific request." });
  }
});

export default router;
