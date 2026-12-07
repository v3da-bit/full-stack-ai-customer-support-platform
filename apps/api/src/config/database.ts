import { PrismaClient } from "@prisma/client";
import { env, isDev } from "./env.js";
import { logger } from "./logger.js";
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } }, log: ["warn", "error"] });
if (isDev) {
  globalForPrisma.prisma = prisma;
}
export async function connectDatabase(): Promise<void> {
  await prisma.$connect();
  logger.info("Database connected");
}
export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
