import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/invitations/:token
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    const invitation = await prisma.invitation.findUnique({
      where: { token },
      include: {
        project: {
          select: { id: true, name: true, description: true },
        },
      },
    });

    if (!invitation) {
      return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
    }

    return NextResponse.json(invitation);
  } catch (error) {
    console.error("Get invitation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

