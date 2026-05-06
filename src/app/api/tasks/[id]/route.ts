import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { updateTaskSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

// PATCH /api/tasks/:id - Update a task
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
    
    const body = await request.json();
    
    // Validate input
    const validatedData = updateTaskSchema.parse(body);
    
    // Find the task
    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        project: {
          include: {
            memberships: true
          }
        }
      }
    });
    
    if (!task) {
      return NextResponse.json(
        { error: "Task not found" },
        { status: 404 }
      );
    }
    
    // Check if user is a member of the project
    const membership: any = task.project.memberships.find((m: any) => m.userId === userId);
    
    if (!membership) {
      return NextResponse.json(
        { error: "Forbidden: User not a member of this project" },
        { status: 403 }
      );
    }
    
    // Check permissions:
    // - Admins can update any task
    // - Members can only update tasks assigned to them
    if (membership.role !== "ADMIN" && task.assigneeId !== userId) {
      return NextResponse.json(
        { error: "Forbidden: Can only update tasks assigned to you" },
        { status: 403 }
      );
    }
    
    // Check if assignee is a member of the project (if provided)
    if (validatedData.assigneeId) {
      const assigneeMembership: any = task.project.memberships.find(
        (m: any) => m.userId === validatedData.assigneeId
      );
      
      if (!assigneeMembership) {
        return NextResponse.json(
          { error: "Assignee must be a member of the project" },
          { status: 400 }
        );
      }
    }
    
    // Update task
    const updatedTask = await prisma.task.update({
      where: { id },
      data: {
        title: validatedData.title,
        description: validatedData.description,
        status: validatedData.status,
        dueDate: validatedData.dueDate,
        assigneeId: validatedData.assigneeId
      },
      include: {
        assignee: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    await logActivity(task.projectId, userId, `Task updated: ${updatedTask.title}`);
    
    return NextResponse.json(updatedTask);
  } catch (error: any) {
    console.error("Update task error:", error);
    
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

// DELETE /api/tasks/:id - Delete a task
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
    
    // Find the task with project info
    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        project: {
          include: {
            memberships: true
          }
        }
      }
    });
    
    if (!task) {
      return NextResponse.json(
        { error: "Task not found" },
        { status: 404 }
      );
    }
    
    // Check if user is a member of the project
    const membership: any = task.project.memberships.find((m: any) => m.userId === userId);
    
    if (!membership) {
      return NextResponse.json(
        { error: "Forbidden: User not a member of this project" },
        { status: 403 }
      );
    }
    
    // Only admins can delete tasks
    if (membership.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Admin access required to delete tasks" },
        { status: 403 }
      );
    }
    
    // Delete task
    await prisma.task.delete({
      where: { id }
    });

    await logActivity(task.projectId, userId, `Task deleted: ${task.title}`);
    
    return NextResponse.json({ message: "Task deleted successfully" });
  } catch (error) {
    console.error("Delete task error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
