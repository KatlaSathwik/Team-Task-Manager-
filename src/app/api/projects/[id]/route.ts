import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { updateProjectSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

// GET /api/projects/:id - Get a specific project
export async function GET(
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
    
    // Check if user is a member of the project
    const membership = await prisma.membership.findUnique({
      where: {
        userId_projectId: {
          userId,
          projectId: id
        }
      }
    });
    
    if (!membership) {
      return NextResponse.json(
        { error: "Forbidden: User not a member of this project" },
        { status: 403 }
      );
    }
    
    // Get project with all related data
    const project = await prisma.project.findUnique({
      where: { id },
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
        tasks: {
          include: {
            assignee: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        },
        activityLogs: {
          orderBy: { createdAt: "desc" },
          take: 100,
          include: {
            user: { select: { id: true, name: true, email: true } }
          }
        }
      }
    });
    
    if (!project) {
      return NextResponse.json(
        { error: "Project not found" },
        { status: 404 }
      );
    }
    
    return NextResponse.json(project);
  } catch (error) {
    console.error("Get project error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// PATCH /api/projects/:id - Update a project
export async function PATCH(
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
    const validatedData = updateProjectSchema.parse(body);

    const existingProject = await prisma.project.findUnique({ where: { id } });
    if (!existingProject) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (validatedData.deadline && validatedData.deadline <= existingProject.startDate) {
      return NextResponse.json(
        { error: "Deadline must be greater than project start date" },
        { status: 400 }
      );
    }
    
    // Update project
    const project = await prisma.project.update({
      where: { id },
      data: {
        name: validatedData.name,
        description: validatedData.description,
        deadline: validatedData.deadline
      }
    });

    await logActivity(id, userId, `Project updated: ${project.name}`);
    
    return NextResponse.json(project);
  } catch (error) {
    console.error("Update project error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE /api/projects/:id - Delete a project
export async function DELETE(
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
    
    // Delete related records in order to avoid foreign key constraints
    await prisma.$transaction(async (tx) => {
      // Delete activity logs
      await tx.activityLog.deleteMany({
        where: { projectId: id }
      });
      
      // Delete invitations
      await tx.invitation.deleteMany({
        where: { projectId: id }
      });
      
      // Delete tasks
      await tx.task.deleteMany({
        where: { projectId: id }
      });
      
      // Delete memberships
      await tx.membership.deleteMany({
        where: { projectId: id }
      });
      
      // Finally delete the project
      await tx.project.delete({
        where: { id }
      });
    });
    
    return NextResponse.json({ message: "Project deleted successfully" });
  } catch (error) {
    console.error("Delete project error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
