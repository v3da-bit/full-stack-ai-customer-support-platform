import { registerSchema, loginSchema } from "../validators/auth.validator.js";
import { getAuth } from "../middleware/auth.middleware.js";
import { env } from "../config/env.js";
import { prisma } from "../config/database.js";
import type { Request, Response } from "express";
import { authService } from "../services/auth.service.js";

export class AuthController {
  async register(req: Request, res: Response): Promise<void> {
    const result = await authService.register(registerSchema.parse(req.body));
    setRefreshCookie(res, result.tokens.refreshToken);
    res.status(201).json({
      success: true,
      message: "Organization and administrator account created successfully",
      data: result,
    });
  }

  async login(req: Request, res: Response): Promise<void> {
    const result = await authService.login(loginSchema.parse(req.body));
    setRefreshCookie(res, result.tokens.refreshToken);
    res.status(200).json({
      success: true,
      message: "Login successful",
      data: result,
    });
  }

  async me(req: Request, res: Response): Promise<void> {
    res.status(200).json({
      success: true,
      data: {
        user: await prisma.user.findUnique({
          where: { id: getAuth(req).userId },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            organizationId: true,
          },
        }),
      },
    });
  }
}

export const authController = new AuthController();

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie("refresh_token", token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/v1/auth",
    maxAge: 7 * 86400000,
  });
}
