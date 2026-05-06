import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createTaskSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

// GET /api/projects/:id/tasks - Get all tasks for a project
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
    
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const assigneeId = searchParams.get("assigneeId");
    const search = searchParams.get("search");

    // Get all tasks for the project (with filters/search)
    const tasks = await prisma.task.findMany({
      where: {
        projectId: id,
        ...(status ? { status } : {}),
        ...(assigneeId ? { assigneeId } : {}),
        ...(search
          ? {
              title: {
                contains: search,
                mode: "insensitive",
              },
            }
          : {}),
      },
      include: {
        assignee: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }]
    });
    
    return NextResponse.json(tasks);
  } catch (error) {
    console.error("Get tasks error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST /api/projects/:id/tasks - Create a new task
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
    
    const body = await request.json();
    
    // Validate input
    const validatedData = createTaskSchema.parse(body);
    
    // Check if assignee is a member of the project (if provided)
    if (validatedData.assigneeId) {
      const assigneeMembership = await prisma.membership.findUnique({
        where: {
          userId_projectId: {
            userId: validatedData.assigneeId,
            projectId: id
          }
        }
      });
      
      if (!assigneeMembership) {
        return NextResponse.json(
          { error: "Assignee must be a member of the project" },
          { status: 400 }
        );
      }
    }
    
    // Create task
    const task = await prisma.task.create({
      data: {
        title: validatedData.title,
        description: validatedData.description || null,
        status: validatedData.status,
        dueDate: validatedData.dueDate || null,
        projectId: id,
        assigneeId: validatedData.assigneeId || null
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

    await logActivity(id, userId, `Task created: ${task.title}`);
    
    return NextResponse.json(task, { status: 201 });
  } catch (error: any) {
    console.error("Create task error:", error);
    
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
