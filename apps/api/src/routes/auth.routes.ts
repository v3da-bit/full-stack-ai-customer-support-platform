import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import { prisma } from "../config/database.js";
import { authService, hashToken } from "../services/auth.service.js";
import { setRefreshCookie } from "../controllers/auth.controller.js";
import { Router } from "express";
import { authController } from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validator.middleware.js";
import { registerSchema, loginSchema } from "../validators/auth.validator.js";

const router: Router = Router();

router.use(
  rateLimit({
    windowMs: 15 * 60_000,
    limit: env.AUTH_RATE_LIMIT_MAX,
    skip: (req) => req.method === "GET",
  }),
);

router.post("/register", validateBody(registerSchema), (req, res, next) => {
  authController.register(req, res).catch(next);
});

router.post("/login", validateBody(loginSchema), (req, res, next) => {
  authController.login(req, res).catch(next);
});

router.get("/me", authenticate, (req, res, next) => {
  authController.me(req, res).catch(next);
});

router.post("/refresh", async (req, res) => {
  const token = z
    .string()
    .min(1)
    .parse((req.cookies as Record<string, unknown>).refresh_token);
  const result = await authService.refresh(token);
  setRefreshCookie(res, result.tokens.refreshToken);
  res.json({ success: true, data: result });
});
router.post("/logout", async (req, res) => {
  const token: unknown = (req.cookies as Record<string, unknown>).refresh_token;
  if (typeof token === "string") {
    await prisma.session.updateMany({
      where: { refreshToken: hashToken(token) },
      data: { isRevoked: true },
    });
  }
  res.clearCookie("refresh_token", { path: "/api/v1/auth" });
  res.json({ success: true });
});
router.post("/forgot-password", async (req, res) => {
  const body = z.object({ email: z.string().email() }).parse(req.body);
  await authService.forgotPassword(body.email);
  res.json({ success: true, message: "If that account exists, a reset link will be emailed." });
});
router.post("/reset-password", async (req, res) => {
  const body = z
    .object({ token: z.string().min(1), password: z.string().min(8).max(72) })
    .parse(req.body);
  await authService.resetPassword(body.token, body.password);
  res.json({ success: true });
});
export default router;
