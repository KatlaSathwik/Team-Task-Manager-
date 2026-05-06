import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

// PATCH /api/projects/:id/members/:userId - Update a member's role
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  try {
    const { id, userId } = await params;
    const currentUserId = request.headers.get("user-id");
    
    if (!currentUserId) {
      return NextResponse.json(
        { error: "Unauthorized: User not authenticated" },
        { status: 401 }
      );
    }
    
    // Check if current user is admin of the project
    const membership = await prisma.membership.findUnique({
      where: {
        userId_projectId: {
          userId: currentUserId,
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
    
    // Prevent users from changing their own role
    if (currentUserId === userId) {
      return NextResponse.json(
        { error: "Cannot change your own role" },
        { status: 400 }
      );
    }
    
    const body = await request.json();
    
    // Validate input
    if (!body.role) {
      return NextResponse.json(
        { error: "Role is required" },
        { status: 400 }
      );
    }
    
    // Check if the user is a member of the project
    const memberMembership = await prisma.membership.findUnique({
      where: {
        userId_projectId: {
          userId,
          projectId: id
        }
      }
    });
    
    if (!memberMembership) {
      return NextResponse.json(
        { error: "User is not a member of this project" },
        { status: 404 }
      );
    }
    
    // Update member's role
    const updatedMembership = await prisma.membership.update({
      where: {
        userId_projectId: {
          userId,
          projectId: id
        }
      },
      data: {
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

    await logActivity(id, currentUserId, `Member role updated: ${updatedMembership.user.email} -> ${updatedMembership.role}`);
    
    return NextResponse.json(updatedMembership);
  } catch (error) {
    console.error("Update member role error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE /api/projects/:id/members/:userId - Remove a member from a project
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  try {
    const { id, userId } = await params;
    const currentUserId = request.headers.get("user-id");
    
    if (!currentUserId) {
      return NextResponse.json(
        { error: "Unauthorized: User not authenticated" },
        { status: 401 }
      );
    }
    
    // Check if current user is admin of the project
    const membership = await prisma.membership.findUnique({
      where: {
        userId_projectId: {
          userId: currentUserId,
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
    
    // Prevent users from removing themselves
    if (currentUserId === userId) {
      return NextResponse.json(
        { error: "Cannot remove yourself from the project" },
        { status: 400 }
      );
    }
    
    // Check if the user is a member of the project
    const memberMembership = await prisma.membership.findUnique({
      where: {
        userId_projectId: {
          userId,
          projectId: id
        }
      }
    });
    
    if (!memberMembership) {
      return NextResponse.json(
        { error: "User is not a member of this project" },
        { status: 404 }
      );
    }
    
    // Remove member from project
    await prisma.membership.delete({
      where: {
        userId_projectId: {
          userId,
          projectId: id
        }
      }
    });

    await logActivity(id, currentUserId, `Member removed: ${userId}`);
    
    return NextResponse.json({ message: "Member removed successfully" });
  } catch (error) {
    console.error("Remove member error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
