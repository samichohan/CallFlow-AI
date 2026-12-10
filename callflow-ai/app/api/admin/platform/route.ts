// app/api/admin/platform/route.ts
// Platform Super Admin - Root endpoint with navigation

import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/platform
 * Platform admin root - available endpoints
 */
export async function GET(req: NextRequest) {
  try {
    await requireSuperAdmin();

    return NextResponse.json({
      platformAdmin: true,
      endpoints: {
        organizations: "/api/admin/platform/organizations",
        organizationsDetail: "/api/admin/platform/organizations/[id]",
        subscriptions: "/api/admin/platform/subscriptions",
        stats: "/api/admin/platform/stats",
        settings: "/api/admin/platform/settings",
        auditLogs: "/api/admin/platform/audit-logs",
        health: "/api/admin/platform/health",
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: "UNAUTHORIZED", message: "Super admin required" }, { status: 401 });
  }
}