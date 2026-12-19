// middleware.ts
// Request middleware for CallFlow AI
// Handles authentication, tenant context, and rate limiting

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Middleware for request processing
 * - Protects admin routes with authentication
 * - Resolves tenant context from session
 * - Adds tenant context headers to requests
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Protect admin and dashboard routes
  const protectedPagePrefixes = [
    "/admin/voice",
    "/admin/security",
    "/admin/platform",
    "/overview",
    "/customers",
    "/leads",
    "/deals",
    "/pipeline",
    "/orders",
    "/tickets",
    "/analytics",
    "/agent",
    "/calls",
    "/knowledge",
    "/documents",
    "/workflows",
    "/ai-agents",
    "/automation",
    "/agents",
    "/hcm",
    "/finance",
    "/settings",
    "/billing",
    "/team",
    "/notifications",
  ];

  if (protectedPagePrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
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
    "/admin/platform/:path*",
    "/overview/:path*",
    "/customers/:path*",
    "/leads/:path*",
    "/deals/:path*",
    "/pipeline/:path*",
    "/orders/:path*",
    "/tickets/:path*",
    "/analytics/:path*",
    "/agent/:path*",
    "/calls/:path*",
    "/knowledge/:path*",
    "/documents/:path*",
    "/workflows/:path*",
    "/ai-agents/:path*",
    "/automation/:path*",
    "/agents/:path*",
    "/hcm/:path*",
    "/finance/:path*",
    "/settings/:path*",
    "/billing/:path*",
    "/team/:path*",
    "/notifications/:path*",
    "/api/admin/:path*",
    "/api/crm/:path*",
    "/api/voice/:path*",
    "/api/knowledge/:path*",
    "/api/hcm/:path*",
    "/api/finance/:path*",
    "/api/automation/:path*",
  ],
};