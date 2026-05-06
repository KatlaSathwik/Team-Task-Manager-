import { NextRequest, NextResponse } from "next/server";

const protectedRoutes = [
  "/dashboard",
  "/projects",
  "/api/projects",
  "/api/tasks",
  "/api/dashboard",
  "/api/invitations/accept",
];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const needsAuth = protectedRoutes.some((p) => pathname.startsWith(p));
  if (!needsAuth) return NextResponse.next();

  const authHeader = req.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : req.cookies.get("token")?.value;

  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Middleware runs in Edge runtime where jsonwebtoken verification is unreliable.
  // Decode payload for routing/header propagation; API routes still enforce auth/authorization.
  const decoded = decodeJwtPayload(token);
  if (!decoded?.userId || !decoded?.email) {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("user-id", decoded.userId);
  requestHeaders.set("user-email", decoded.email);

  return NextResponse.next({ request: { headers: requestHeaders } });
}

function decodeJwtPayload(token: string): { userId?: string; email?: string } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/projects/:path*",
    "/api/projects/:path*",
    "/api/tasks/:path*",
    "/api/dashboard",
    "/api/invitations/accept",
  ],
};

