import { getAuth } from "../middleware/auth.middleware.js";
import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "../config/database.js";
import { authenticate, requireRole } from "../middleware/auth.middleware.js";
import { AppError } from "../utils/errors.js";
const router: Router = Router();
router.use(authenticate);
router.get("/notifications", async (req, res) => {
  res.json({
    success: true,
    data: await prisma.notification.findMany({
      where: { userId: getAuth(req).userId },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  });
});
router.patch("/notifications/:id", async (req, res) => {
  await prisma.notification.updateMany({
    where: { id: req.params.id, userId: getAuth(req).userId },
    data: { isRead: true },
  });
  res.json({ success: true });
});
router.get("/agents", requireRole("ADMIN", "AGENT"), async (req, res) => {
  res.json({
    success: true,
    data: await prisma.user.findMany({
      where: {
        organizationId: getAuth(req).organizationId,
        isActive: true,
        role: { in: ["ADMIN", "AGENT", "SUPER_ADMIN"] },
      },
      select: { id: true, firstName: true, lastName: true },
    }),
  });
});
router.use(requireRole("ADMIN"));
router.get("/members", async (req, res) => {
  res.json({
    success: true,
    data: await prisma.user.findMany({
      where: { organizationId: getAuth(req).organizationId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
      },
    }),
  });
});
router.post("/members", async (req, res) => {
  const body = z
    .object({
      email: z.string().trim().toLowerCase().email(),
      password: z.string().min(8).max(72),
      firstName: z.string().min(1),
      lastName: z.string().min(1),
      role: z.enum(["CUSTOMER", "AGENT", "ADMIN"]),
    })
    .parse(req.body);
  const passwordHash = await bcrypt.hash(body.password, 12);
  const member = await prisma.$transaction(async (tx) => {
    const organizationId = getAuth(req).organizationId;
    await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${organizationId} FOR UPDATE`;
    const org = await tx.organization.findUniqueOrThrow({ where: { id: organizationId } });
    if (
      body.role !== "CUSTOMER" &&
      (await tx.user.count({
        where: { organizationId, isActive: true, role: { in: ["ADMIN", "AGENT"] } },
      })) >= org.maxAgents
    ) {
      throw new AppError("Agent limit reached", 400, "LIMIT_EXCEEDED");
    }
    const { password: _password, ...data } = body;
    return tx.user.create({
      data: { ...data, passwordHash, organizationId },
      select: { id: true, email: true, role: true },
    });
  });
  res.status(201).json({ success: true, data: member });
});
router.patch("/members/:id", async (req, res) => {
  const body = z.object({ isActive: z.boolean() }).parse(req.body);
  if (req.params.id === getAuth(req).userId) {
    throw new AppError("You cannot disable your own account", 400, "SELF_DISABLE");
  }
  await prisma.$transaction(async (tx) => {
    const target = await tx.user.findFirst({
      where: { id: req.params.id, organizationId: getAuth(req).organizationId },
    });
    if (!target || target.role === "SUPER_ADMIN") {
      throw new AppError("Member not found", 404, "NOT_FOUND");
    }
    if (body.isActive && !target.isActive && target.role !== "CUSTOMER") {
      const organizationId = getAuth(req).organizationId;
      await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${organizationId} FOR UPDATE`;
      const org = await tx.organization.findUniqueOrThrow({ where: { id: organizationId } });
      const activeStaff = await tx.user.count({
        where: { organizationId, isActive: true, role: { in: ["ADMIN", "AGENT"] } },
      });
      if (activeStaff >= org.maxAgents) {
        throw new AppError("Agent limit reached", 400, "LIMIT_EXCEEDED");
      }
    }
    await tx.user.update({ where: { id: target.id }, data: body });
    if (!body.isActive) {
      await tx.session.updateMany({ where: { userId: target.id }, data: { isRevoked: true } });
    }
  });
  res.json({ success: true });
});
router.get("/settings", async (req, res) => {
  res.json({
    success: true,
    data: await prisma.aiSetting.upsert({
      where: { organizationId: getAuth(req).organizationId },
      create: {
        organizationId: getAuth(req).organizationId,
        systemPrompt: "Answer customer questions using the organization's knowledge base.",
      },
      update: {},
    }),
  });
});
router.put("/settings", async (req, res) => {
  const data = z
    .object({
      model: z.string().min(1).max(100),
      temperature: z.number().min(0).max(2),
      maxTokens: z.number().int().min(100).max(4096),
      confidenceThreshold: z.number().min(0).max(1),
      systemPrompt: z.string().min(1).max(8000),
      enableEscalation: z.boolean(),
    })
    .parse(req.body);
  res.json({
    success: true,
    data: await prisma.aiSetting.upsert({
      where: { organizationId: getAuth(req).organizationId },
      create: { ...data, organizationId: getAuth(req).organizationId },
      update: data,
    }),
  });
});
export default router;
