import { randomUUID, randomBytes, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { z } from "zod";
import { env } from "../config/env.js";
import { prisma } from "../config/database.js";
import { emailQueue } from "../config/queues.js";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/errors.js";

const payloadSchema = z.object({
  userId: z.string(),
  organizationId: z.string(),
  role: z.nativeEnum(Role),
  email: z.string(),
  sessionId: z.string(),
});
export type TokenPayload = z.infer<typeof payloadSchema>;
export const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");
const publicUser = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  organizationId: true,
} as const;
export class AuthService {
  async register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    organizationName: string;
  }) {
    const email = data.email.toLowerCase();
    if (await prisma.user.findUnique({ where: { email } })) {
      throw new AppError("Email already registered", 409, "EMAIL_EXISTS");
    }
    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: data.organizationName,
          slug: `${data.organizationName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${randomUUID()}`,
          aiSettings: {
            create: {
              systemPrompt:
                "You are a helpful customer support assistant. Answer using the organization's knowledge base.",
            },
          },
        },
      });
      return tx.user.create({
        data: {
          email,
          passwordHash,
          firstName: data.firstName,
          lastName: data.lastName,
          role: Role.ADMIN,
          organizationId: organization.id,
        },
        select: publicUser,
      });
    });
    await emailQueue
      .add("welcome", {
        to: user.email,
        subject: "Welcome to your support workspace",
        template: "welcome",
        context: { message: "Your workspace is ready. Upload your knowledge base to get started." },
      })
      .catch((error: unknown) => logger.error("Welcome email could not be queued", { error }));
    return { user, tokens: await this.generateTokens(user) };
  }
  async login(data: { email: string; password: string }) {
    const user = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });
    if (
      !user ||
      !user.isActive ||
      user.deletedAt ||
      !(await bcrypt.compare(data.password, user.passwordHash))
    ) {
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }
    const safe = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: publicUser,
    });
    return { user: safe, tokens: await this.generateTokens(safe) };
  }
  async generateTokens(user: { id: string; email: string; organizationId: string; role: Role }) {
    const sessionId = randomUUID();
    const payload: TokenPayload = {
      userId: user.id,
      email: user.email,
      organizationId: user.organizationId,
      role: user.role,
      sessionId,
    };
    const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: "15m" });
    const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
      expiresIn: "7d",
      jwtid: randomUUID(),
    });
    await prisma.session.create({
      data: {
        id: sessionId,
        userId: user.id,
        refreshToken: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + 7 * 86400000),
      },
    });
    return { accessToken, refreshToken };
  }
  async refresh(token: string) {
    let payload: TokenPayload;
    try {
      payload = payloadSchema.parse(
        jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ["HS256"] }),
      );
    } catch {
      throw new AppError("Session expired; sign in again", 401, "INVALID_REFRESH_TOKEN");
    }
    const user = await prisma.user.findFirst({
      where: { id: payload.userId, isActive: true, deletedAt: null },
      select: publicUser,
    });
    if (!user) {
      throw new AppError("Session expired", 401, "INVALID_REFRESH_TOKEN");
    }
    const sessionId = randomUUID();
    const nextPayload = {
      userId: user.id,
      organizationId: user.organizationId,
      email: user.email,
      role: user.role,
      sessionId,
    };
    const accessToken = jwt.sign(nextPayload, env.JWT_ACCESS_SECRET, { expiresIn: "15m" });
    const refreshToken = jwt.sign(nextPayload, env.JWT_REFRESH_SECRET, {
      expiresIn: "7d",
      jwtid: randomUUID(),
    });
    await prisma.$transaction(async (tx) => {
      const consumed = await tx.session.updateMany({
        where: {
          id: payload.sessionId,
          userId: user.id,
          refreshToken: hashToken(token),
          isRevoked: false,
          expiresAt: { gt: new Date() },
        },
        data: { isRevoked: true },
      });
      if (consumed.count !== 1) {
        throw new AppError("Session expired; sign in again", 401, "INVALID_REFRESH_TOKEN");
      }
      await tx.session.create({
        data: {
          id: sessionId,
          userId: user.id,
          refreshToken: hashToken(refreshToken),
          expiresAt: new Date(Date.now() + 7 * 86400000),
        },
      });
    });
    return { user, tokens: { accessToken, refreshToken } };
  }
  verifyAccessToken(token: string): TokenPayload {
    try {
      return payloadSchema.parse(
        jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] }),
      );
    } catch {
      throw new AppError("Invalid or expired access token", 401, "INVALID_TOKEN");
    }
  }
  async forgotPassword(email: string) {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user?.isActive) {
      return;
    }
    const token = randomBytes(32).toString("hex");
    await prisma.user.update({
      where: { id: user.id },
      data: { resetToken: hashToken(token), resetTokenExpiry: new Date(Date.now() + 3600000) },
    });
    await emailQueue.add("password-reset", {
      to: user.email,
      subject: "Reset your password",
      template: "password_reset",
      context: { link: `${env.FRONTEND_URL}/reset-password?token=${token}` },
    });
  }
  async resetPassword(token: string, password: string) {
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findFirst({
        where: {
          resetToken: hashToken(token),
          resetTokenExpiry: { gt: new Date() },
          isActive: true,
        },
      });
      if (!user) {
        throw new AppError("Invalid or expired reset link", 400, "INVALID_RESET_TOKEN");
      }
      const result = await tx.user.updateMany({
        where: { id: user.id, resetToken: hashToken(token), resetTokenExpiry: { gt: new Date() } },
        data: { passwordHash, resetToken: null, resetTokenExpiry: null },
      });
      if (result.count !== 1) {
        throw new AppError("Reset link already used", 400, "INVALID_RESET_TOKEN");
      }
      await tx.session.updateMany({ where: { userId: user.id }, data: { isRevoked: true } });
    });
  }
}
export const authService = new AuthService();
