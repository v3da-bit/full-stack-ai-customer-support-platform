import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
const prisma = new PrismaClient();
try {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password || password.length < 8)
    throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (at least 8 characters)");
  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    await prisma.organization.create({
      data: {
        name: "Local workspace",
        slug: "local-workspace",
        aiSettings: {
          create: { systemPrompt: "Answer customer questions using the knowledge base." },
        },
        users: {
          create: {
            email,
            passwordHash: await bcrypt.hash(password, 12),
            firstName: "Local",
            lastName: "Admin",
            role: "ADMIN",
          },
        },
      },
    });
  }
} finally {
  await prisma.$disconnect();
}
