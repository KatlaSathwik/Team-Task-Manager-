import { prisma } from "@/lib/prisma";

export async function logActivity(projectId: string, userId: string, message: string) {
  try {
    await prisma.activityLog.create({
      data: {
        projectId,
        userId,
        message,
      },
    });
  } catch (error) {
    console.error("Activity log write failed:", error);
  }
}

