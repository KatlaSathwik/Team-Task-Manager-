import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/dashboard - Get dashboard data for the authenticated user
export async function GET(request: Request) {
  try {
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
      select: {
        id: true,
        name: true
      }
    });
    
    const projectIds = projects.map((project: any) => project.id);
    
    // Get task statistics
    const totalTasks = await prisma.task.count({
      where: {
        projectId: {
          in: projectIds
        }
      }
    });
    
    // Get tasks by status
    const tasksByStatus: any = await prisma.task.groupBy({
      by: ["status"],
      where: {
        projectId: {
          in: projectIds
        }
      },
      _count: true
    });
    
    // Transform tasksByStatus to a more usable format
    const statusCounts = {
      TODO: 0,
      IN_PROGRESS: 0,
      DONE: 0
    };
    
    tasksByStatus.forEach((group: any) => {
      statusCounts[group.status as keyof typeof statusCounts] = group._count;
    });
    
    // Get overdue tasks (dueDate < now AND not DONE)
    const now = new Date();
    const overdueTasks = await prisma.task.findMany({
      where: {
        projectId: {
          in: projectIds
        },
        dueDate: {
          lt: now
        },
        status: {
          not: "DONE"
        }
      },
      include: {
        project: {
          select: {
            id: true,
            name: true
          }
        },
        assignee: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        dueDate: "asc"
      }
    });
    
    // Return dashboard data
    return NextResponse.json({
      projects: projects.length,
      totalTasks,
      tasksByStatus: statusCounts,
      overdueTasks
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}