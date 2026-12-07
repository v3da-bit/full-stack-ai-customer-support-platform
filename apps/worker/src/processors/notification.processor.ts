import type { NotificationJob } from "@ai-support/types";
import { prisma } from "../config/database.js";
export async function sendNotification(job: NotificationJob, jobId?: string): Promise<void> {
  const user = await prisma.user.findFirst({
    where: { id: job.userId, organizationId: job.organizationId, isActive: true },
  });
  if (!user) {
    return;
  }
  const data = { userId: user.id, title: job.title, message: job.message, link: job.link ?? null };
  if (jobId) {
    await prisma.notification.upsert({
      where: { id: jobId },
      create: { id: jobId, ...data },
      update: {},
    });
  } else {
    await prisma.notification.create({ data });
  }
}
