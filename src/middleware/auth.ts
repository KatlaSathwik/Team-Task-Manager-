import { NextRequest, NextFetchEvent, NextMiddleware, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";

// Define the middleware function
export function authMiddleware(middleware: NextMiddleware) {
  return async (request: NextRequest, event: NextFetchEvent) => {
    // Get the authorization header
    const authHeader = request.headers.get("authorization");
    
    // If no authorization header, return 401
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return new NextResponse(
        JSON.stringify({ error: "Unauthorized: No token provided" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" }
        }
      );
    }
    
    // Extract token from header
    const token = authHeader.substring(7); // Remove "Bearer " prefix
    
    // Verify token
    const decoded = verifyToken(token);
    
    if (!decoded) {
      return new NextResponse(
        JSON.stringify({ error: "Unauthorized: Invalid token" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" }
        }
      );
    }
    
    // Add user info to request headers for later use
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("user-id", decoded.userId);
    requestHeaders.set("user-email", decoded.email);
    
    // Create a new request with updated headers
    const newRequest = new NextRequest(request, {
      headers: requestHeaders
    });
    
    // Call the next middleware
    return middleware(newRequest, event);
  };
}