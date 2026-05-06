import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

// POST /api/projects/:id/members - Add a member to a project
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const userId = request.headers.get("user-id");
    
    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized: User not authenticated" },
        { status: 401 }
      );
    }
    
    // Check if user is admin of the project
    const membership = await prisma.membership.findUnique({
      where: {
        userId_projectId: {
          userId,
          projectId: id
        }
      }
    });
    
    if (!membership || membership.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Admin access required" },
        { status: 403 }
      );
    }
    
    const body = await request.json();
    
    // Validate input
    if (!body.email || !body.role) {
      return NextResponse.json(
        { error: "Email and role are required" },
        { status: 400 }
      );
    }
    
    // Find the user by email
    const user = await prisma.user.findUnique({
      where: { email: body.email }
    });
    
    if (!user) {
      return NextResponse.json(
        { error: "User with this email not found" },
        { status: 404 }
      );
    }
    
    // Check if user is already a member
    const existingMembership = await prisma.membership.findUnique({
      where: {
        userId_projectId: {
          userId: user.id,
          projectId: id
        }
      }
    });
    
    if (existingMembership) {
      return NextResponse.json(
        { error: "User is already a member of this project" },
        { status: 400 }
      );
    }
    
    // Add member to project
    const newMembership = await prisma.membership.create({
      data: {
        userId: user.id,
        projectId: id,
        role: body.role
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    await logActivity(id, userId, `Member added: ${newMembership.user.email} (${newMembership.role})`);
    
    return NextResponse.json(newMembership, { status: 201 });
  } catch (error) {
    console.error("Add member error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
