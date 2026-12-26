import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticateToken, requireRole, requireTenant } from "../../middleware/auth-middleware";
import { requireTrustedOrigin } from "../../middleware/trusted-origin";
import { asyncHandler } from "../../utils/asyncHandler";
import { getSender, senderAction, SenderError, updateSender } from "../../services/senderSettings";

export const senderRoutes = Router();
senderRoutes.use(authenticateToken, requireTenant, requireRole(["Owner", "Administrator"]));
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
      res
        .status(502)
        .json({
          message: "Could not finish setup. Try again or ask your administrator to check the email provider.",
        });
    }
  }),
);
