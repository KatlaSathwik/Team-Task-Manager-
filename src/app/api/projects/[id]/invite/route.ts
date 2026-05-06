import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { createInvitationSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";
import { sendInvitationEmail } from "@/lib/email";

// POST /api/projects/:id/invite
export async function POST(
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

    if (!membership || membership.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const validated = createInvitationSchema.parse(body);

    const token = randomBytes(24).toString("hex");

    // Check if there's already a pending invitation for this email and project
    const existingInvitation = await prisma.invitation.findFirst({
      where: {
        email: validated.email,
        projectId: id,
        status: "PENDING",
      },
    });

    if (existingInvitation) {
      return NextResponse.json(
        { error: "An invitation has already been sent to this email address for this project." },
        { status: 409 }
      );
    }

    const invitation = await prisma.invitation.create({
      data: {
        email: validated.email,
        projectId: id,
        role: validated.role,
        token,
        status: "PENDING",
      },
    });

    const project = await prisma.project.findUnique({ 
      where: { id }, 
      select: { 
        name: true, 
        owner: { 
          select: { 
            email: true 
          } 
        } 
      } 
    });
    
    const senderEmail = project?.owner?.email;
    const mail = await sendInvitationEmail(validated.email, token, project?.name || "Project", validated.role, senderEmail);

    // In development, allow the flow to continue even if email fails
    if (!mail.sent) {
      console.error("Failed to send invitation email:", mail.reason);
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          { error: "Failed to send invitation email. Please try again later." },
          { status: 500 }
        );
      } else {
        // In development, log the invitation token for testing
        console.log(`DEV MODE - Invitation token for ${validated.email}: ${token}`);
        console.log(`Invitation link: ${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/invite/${token}`);
      }
    }

    await logActivity(id, userId, `Invitation sent to ${validated.email} as ${validated.role}`);

    return NextResponse.json(
      {
        message: "Invitation created",
        invitation,
        invitationLink: `/invitations/${token}`,
        mail,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Create invitation error:", error);
    if (error.name === "ZodError") {
      return NextResponse.json({ error: "Invalid input data", details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

