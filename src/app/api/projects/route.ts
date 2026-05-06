import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createProjectSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";
import { sendInvitationEmail } from "@/lib/email";
import { randomBytes } from "crypto";

// GET /api/projects - Get all projects for the authenticated user
export async function GET(request: Request) {
  try {
    // In a real implementation, we would get the user ID from the auth middleware
    // For now, we'll simulate this with a placeholder
    const userId = request.headers.get("user-id");
    
    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized: User not authenticated" },
        { status: 401 }
      );
    }
    
    // Get all projects where the user is a member
    const projects = await prisma.project.findMany({
      where: {
        memberships: {
          some: {
            userId: userId
          }
        }
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        memberships: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        },
        _count: {
          select: { tasks: true }
        }
      }
    });
    
    return NextResponse.json(projects);
  } catch (error) {
    console.error("Get projects error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST /api/projects - Create a new project
export async function POST(request: Request) {
  try {
    const userId = request.headers.get("user-id");
    
    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized: User not authenticated" },
        { status: 401 }
      );
    }
    
    const body = await request.json();
    const validatedData = createProjectSchema.parse(body);

    const startDate = validatedData.startDate;
    if (validatedData.deadline <= startDate) {
      return NextResponse.json(
        { error: "Deadline must be greater than start date" },
        { status: 400 }
      );
    }
    
    // Create project
    const project = await prisma.project.create({
      data: {
        name: validatedData.name,
        description: validatedData.description || null,
        ownerId: userId,
        startDate,
        deadline: validatedData.deadline,
        memberships: {
          create: {
            userId: userId,
            role: "ADMIN" // Project creator is always admin
          }
        }
      },
      include: {
        owner: true,
        memberships: true
      }
    });

    await logActivity(project.id, userId, `Project created: ${project.name}`);

    const inviteEmails = (validatedData.inviteEmails || "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    const emailJobs = inviteEmails.map(async (email) => {
      const token = randomBytes(24).toString("hex");
      
      // Check if there's already a pending invitation for this email and project
      const existingInvitation = await prisma.invitation.findFirst({
        where: {
          email,
          projectId: project.id,
          status: "PENDING",
        },
      });

      if (existingInvitation) {
        return { 
          email, 
          token: existingInvitation.token, 
          mail: { sent: false, reason: "Invitation already exists" } 
        };
      }

      const invitation = await prisma.invitation.create({
        data: {
          email,
          projectId: project.id,
          role: "MEMBER",
          token,
          status: "PENDING",
        },
      });

      const mail = await sendInvitationEmail(email, invitation.token, project.name, "MEMBER");
      
      // In development, allow the flow to continue even if email fails
      if (!mail.sent) {
        console.error("Failed to send invitation email:", mail.reason);
        if (process.env.NODE_ENV !== "production") {
          // In development, log the invitation token for testing
          console.log(`DEV MODE - Invitation token for ${email}: ${invitation.token}`);
          console.log(`Invitation link: ${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/invite/${invitation.token}`);
        }
      }
      
      await logActivity(project.id, userId, `Invitation sent to ${email} as MEMBER`);
      return { email, token: invitation.token, mail };
    });

    const inviteResults = await Promise.all(emailJobs);
    
    return NextResponse.json({ project, inviteResults }, { status: 201 });
  } catch (error: any) {
    console.error("Create project error:", error);

    if (error.name === "ZodError") {
      return NextResponse.json(
        { error: "Invalid input data", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
