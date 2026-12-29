import type { Express } from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "../auth";
import { signupRateLimiter } from "../middleware/security";

// Mount before body parsing. Expose only the Better Auth operations we use.
// In particular, login must always pass through our lockout and TOTP checks.
// The remaining app endpoints are registered by loginRoutes after parsing.
export function mountBetterAuth(app: Express) {
  const handle = toNodeHandler(auth);
  app.post("/api/auth/sign-up/email", signupRateLimiter, handle);
  app.get("/api/auth/get-session", handle);
  app.post("/api/auth/sign-out", handle);
}
