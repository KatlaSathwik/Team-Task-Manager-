import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/projects/:id/activity
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const userId = request.headers.get("user-id");

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized: User not authenticated" }, { status: 401 });
    }

    const membership = await prisma.membership.findUnique({
      where: { userId_projectId: { userId, projectId: id } },
    });

    if (!membership) {
      return NextResponse.json({ error: "Forbidden: User not a member of this project" }, { status: 403 });
    }

    const logs = await prisma.activityLog.findMany({
      where: { projectId: id },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    return NextResponse.json(logs);
  } catch (error) {
    console.error("Get activity logs error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

