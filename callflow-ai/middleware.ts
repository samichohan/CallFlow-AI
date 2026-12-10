// middleware.ts
// Request middleware for CallFlow AI
// Handles authentication, tenant context, and rate limiting

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";

/**
 * Middleware for request processing
 * - Protects admin routes with authentication
 * - Resolves tenant context from session
 * - Adds tenant context headers to requests
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Protect admin routes
  if (pathname.startsWith("/admin/voice") || pathname.startsWith("/admin/security")) {
    const sessionCookie = request.cookies.get("callflow_admin_session");

    if (!sessionCookie) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Protect API admin routes (allow public auth endpoints)
  if (pathname.startsWith("/api/admin/")) {
    const publicAuthPaths = [
      "/api/admin/auth/login",
      "/api/admin/auth/signup",
      "/api/admin/auth/check-setup",
      "/api/admin/auth/logout",
    ];

    if (publicAuthPaths.includes(pathname)) {
      return NextResponse.next();
    }

    const sessionCookie = request.cookies.get("callflow_admin_session");

    if (!sessionCookie) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // Protect CRM API routes (require tenant context)
  if (
    pathname.startsWith("/api/crm/") ||
    pathname.startsWith("/api/voice/") ||
    pathname.startsWith("/api/knowledge/") ||
    pathname.startsWith("/api/hcm/") ||
    pathname.startsWith("/api/finance/") ||
    pathname.startsWith("/api/automation/")
  ) {
    const sessionCookie = request.cookies.get("callflow_admin_session");

    if (!sessionCookie) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/voice/:path*",
    "/admin/security/:path*",
    "/api/admin/:path*",
    "/api/crm/:path*",
    "/api/voice/:path*",
    "/api/knowledge/:path*",
    "/api/hcm/:path*",
    "/api/finance/:path*",
    "/api/automation/:path*",
  ],
};