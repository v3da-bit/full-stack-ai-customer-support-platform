import { prisma } from "../config/database.js";
import type { Request, Response, NextFunction } from "express";
import { Role } from "@prisma/client";
import { authService, type TokenPayload } from "../services/auth.service.js";
import { AppError } from "../utils/errors.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: TokenPayload;
      organizationId?: string;
    }
  }
}

export const authenticate = async (req: Request, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    throw new AppError(
      "Authentication required. Please provide a Bearer token.",
      401,
      "UNAUTHORIZED",
    );
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    throw new AppError("Invalid Bearer token format", 401, "UNAUTHORIZED");
  }

  const payload = authService.verifyAccessToken(token);

  const session = await prisma.session.findFirst({
    where: {
      id: payload.sessionId,
      userId: payload.userId,
      isRevoked: false,
      expiresAt: { gt: new Date() },
      user: { isActive: true, deletedAt: null },
    },
    include: { user: true },
  });
  if (!session) {
    throw new AppError("Session expired", 401, "INVALID_TOKEN");
  }
  payload.role = session.user.role;
  payload.organizationId = session.user.organizationId;
  req.user = payload;
  req.organizationId = payload.organizationId;
  next();
};

export const requireRole = (...roles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new AppError("Authentication required", 401, "UNAUTHORIZED");
    }

    if (!roles.includes(req.user.role) && req.user.role !== Role.SUPER_ADMIN) {
      throw new AppError(`Forbidden. Requires one of roles: ${roles.join(", ")}`, 403, "FORBIDDEN");
    }

    next();
  };
};

export function getAuth(req: Request): TokenPayload {
  if (!req.user) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }
  return req.user;
}
