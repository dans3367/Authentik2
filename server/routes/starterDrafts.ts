import type { Response } from "express";
import { z } from "zod";
import type { StarterKind } from "@shared/starters";
import type { ShopFilteredRequest } from "../middleware/shop-filter";
import { requestStarters, runInitialSetupWorker } from "../workers/InitialSetupWorker";

const starterRequest = z.union([
  z.object({ style: z.string() }).strict(),
  z.object({ retry: z.literal(true) }).strict(),
]);

export function startDrafts(kind: StarterKind) {
  return async (req: ShopFilteredRequest, res: Response) => {
    try {
      const { tenantId, id } = req.user!;
      const result = await requestStarters(tenantId, id, kind, starterRequest.parse(req.body), req.shopId);
      if (result === "unavailable") return res.status(503).json({ message: "Generation is unavailable right now." });
      if (result === "onboarding") return res.status(409).json({ message: "Finish setting up your company first." });
      if (result === "shop") return res.status(400).json({ message: "Choose an active shop." });
      if (result === "busy") return res.status(409).json({ message: `Another shop is already generating ${kind}s.` });
      if (result === "exists") return res.status(409).json({ message: `Your first ${kind} already exists.` });
      if (result === "finished") return res.status(409).json({ message: "There are no unfinished drafts." });
      runInitialSetupWorker();
      res.status(202).json({ status: "working" });
    } catch (error) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: "Choose a valid style." });
      console.error("[Starter drafts]", kind, error instanceof Error ? error.name : "Unknown");
      res.status(500).json({ message: "Couldn’t start your drafts. Please try again." });
    }
  };
}
