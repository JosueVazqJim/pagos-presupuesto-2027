import "server-only";
import { prisma } from "@/lib/prisma";

export async function countUnreadNotifications(userId: string): Promise<number> {
  return prisma.notification.count({ where: { recipientId: userId, readAt: null } });
}

export async function listNotifications(userId: string, take = 50) {
  return prisma.notification.findMany({
    where: { recipientId: userId },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      message: true,
      readAt: true,
      createdAt: true,
      request: { select: { folio: true } },
    },
  });
}
