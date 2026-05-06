import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { acceptInvitationSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

// POST /api/invitations/accept
export async function POST(request: Request) {
  try {
    const userId = request.headers.get("user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized: User not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const validated = acceptInvitationSchema.parse(body);

    const invitation = await prisma.invitation.findUnique({
      where: { token: validated.token },
    });

    if (!invitation) {
      return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
    }

    if (invitation.status !== "PENDING") {
      return NextResponse.json({ error: "Invitation is not pending" }, { status: 400 });
    }

    const existingMembership = await prisma.membership.findUnique({
      where: {
        userId_projectId: {
          userId,
          projectId: invitation.projectId,
        },
      },
    });

    if (existingMembership) {
      await prisma.invitation.update({
        where: { id: invitation.id },
        data: { status: "ACCEPTED" },
      });
      return NextResponse.json({ message: "Already a member; invitation marked accepted" });
    }

    const membership = await prisma.membership.create({
      data: {
        userId,
        projectId: invitation.projectId,
        role: invitation.role,
      },
    });

    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: "ACCEPTED" },
    });

    await logActivity(invitation.projectId, userId, `Invitation accepted by user ${userId}`);

    return NextResponse.json({ message: "Invitation accepted", membership }, { status: 201 });
  } catch (error: any) {
    console.error("Accept invitation error:", error);
    if (error.name === "ZodError") {
      return NextResponse.json({ error: "Invalid input data", details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

