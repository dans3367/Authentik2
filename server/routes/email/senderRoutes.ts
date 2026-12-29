import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticateToken, requireRole, requireTenant } from "../../middleware/auth-middleware";
import { requireTrustedOrigin } from "../../middleware/trusted-origin";
import { asyncHandler } from "../../utils/asyncHandler";
import {
  aliasAvailability,
  getSender,
  senderAction,
  SenderError,
  suggestAlias,
  updateSender,
} from "../../services/senderSettings";

export const senderRoutes = Router();
senderRoutes.use(authenticateToken, requireTenant, requireRole(["Owner", "Administrator"]));
const lookupLimit = rateLimit({
  windowMs: 60000,
  limit: 60,
  keyGenerator: (req: any) => req.user.tenantId,
  message: { message: "Please wait a minute before checking another address." },
});
senderRoutes.get(
  "/onboarding",
  lookupLimit,
  asyncHandler(async (req, res) => {
    const tenantId = req.user.tenantId;
    const settings = await getSender(tenantId);
    const base = typeof req.query.base === "string" && /^[a-z0-9]{1,64}$/.test(req.query.base) ? req.query.base : undefined;
    const suggestion = settings.alias?.split("@")[0] || (await suggestAlias(tenantId, base));
    res.set("Cache-Control", "no-store").json({ ...settings, suggestion });
  }),
);
senderRoutes.get(
  "/availability",
  lookupLimit,
  asyncHandler(async (req, res) => {
    const local = typeof req.query.local === "string" ? req.query.local : "";
    res.set("Cache-Control", "no-store").json(await aliasAvailability(req.user.tenantId, local));
  }),
);
senderRoutes.get(
  "/",
  asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store").json(await getSender(req.user.tenantId));
  }),
);
senderRoutes.post(
  "/",
  requireTrustedOrigin,
  rateLimit({
    windowMs: 60000,
    limit: 12,
    keyGenerator: (req: any) => req.user.tenantId,
    message: { message: "Please wait a minute before checking again." },
  }),
  asyncHandler(async (req, res) => {
    const action = senderAction.safeParse(req.body);
    if (!action.success) return res.status(400).json({ message: "Enter a valid sender address." });
    try {
      res.json(await updateSender(req.user.tenantId, action.data));
    } catch (error) {
      if (error instanceof SenderError) return res.status(error.status).json({ message: error.message });
      console.error("[sender] Setup failed", error instanceof Error ? error.message : "unknown error");
      res.status(502).json({
        message: "Could not finish setup. Try again or ask your administrator to check the email provider.",
      });
    }
  }),
);
