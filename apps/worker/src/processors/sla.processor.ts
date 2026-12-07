import { prisma } from "../config/database.js";
/** One durable alert per overdue ticket/recipient; safe across worker restarts. */
export async function checkOverdueTickets(): Promise<void> {
  const tickets = await prisma.ticket.findMany({
    where: { slaDueDate: { lt: new Date() }, status: { notIn: ["RESOLVED", "CLOSED"] } },
    take: 1000,
  });
  for (const ticket of tickets) {
    const recipients = ticket.assignedAgentId
      ? [{ id: ticket.assignedAgentId }]
      : await prisma.user.findMany({
          where: { organizationId: ticket.organizationId, role: "ADMIN", isActive: true },
          select: { id: true },
        });
    for (const recipient of recipients) {
      const id = `sla-${ticket.id}-${recipient.id}`;
      await prisma.notification.upsert({
        where: { id },
        create: {
          id,
          userId: recipient.id,
          title: "Ticket response overdue",
          message: `#${ticket.ticketNumber}: ${ticket.title}`,
          link: `/tickets?id=${ticket.id}`,
        },
        update: {},
      });
    }
  }
}
