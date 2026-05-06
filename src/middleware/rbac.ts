import { NextRequest, NextFetchEvent, NextMiddleware, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Define the RBAC middleware function
export function rbacMiddleware(middleware: NextMiddleware, requiredRole: "ADMIN" | "MEMBER") {
  return async (request: NextRequest, event: NextFetchEvent) => {
    // Get user ID from request headers (set by auth middleware)
    const userId = request.headers.get("user-id");
    
    if (!userId) {
      return new NextResponse(
        JSON.stringify({ error: "Unauthorized: User not authenticated" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" }
        }
      );
    }
    
    // Extract project ID from URL if needed
    const url = new URL(request.url);
    const projectId = url.pathname.split("/")[3]; // Assuming URL structure like /api/projects/:id/...
    
    if (!projectId) {
      return new NextResponse(
        JSON.stringify({ error: "Bad Request: Project ID not found" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" }
        }
      );
    }
    
    // Check if user has the required role for this project
    const membership = await prisma.membership.findUnique({
      where: {
        userId_projectId: {
          userId,
          projectId
        }
      }
    });
    
    if (!membership) {
      return new NextResponse(
        JSON.stringify({ error: "Forbidden: User not a member of this project" }),
        {
          status: 403,
          headers: { "Content-Type": "application/json" }
        }
      );
    }
    
    // Check role permissions
    if (requiredRole === "ADMIN" && membership.role !== "ADMIN") {
      return new NextResponse(
        JSON.stringify({ error: "Forbidden: Admin access required" }),
        {
          status: 403,
          headers: { "Content-Type": "application/json" }
        }
      );
    }
    
    // Add membership info to request headers for later use
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("membership-role", membership.role);
    
    // Create a new request with updated headers
    const newRequest = new NextRequest(request, {
      headers: requestHeaders
    });
    
    // Call the next middleware
    return middleware(newRequest, event);
  };
}