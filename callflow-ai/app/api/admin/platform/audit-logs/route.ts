// app/api/admin/platform/audit-logs/route.ts
// Platform Super Admin - Audit logs

import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/platform/audit-logs
 * Platform admin audit logs listing with filters
 */
export async function GET(req: NextRequest) {
  try {
    await requireSuperAdmin();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = Math.min(parseInt(searchParams.get("pageSize") || "20", 10), 100);
    const action = searchParams.get("action");
    const organizationId = searchParams.get("organizationId");
    const adminUserId = searchParams.get("adminUserId");
    const search = searchParams.get("search");
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortOrder = searchParams.get("sortOrder") || "desc";

    const where: any = {};
    if (action) where.action = action;
    if (organizationId) where.organizationId = organizationId;
    if (adminUserId) where.adminUserId = adminUserId;
    if (search) {
      where.OR = [
        { action: { contains: search, mode: "insensitive" } },
        { field: { contains: search, mode: "insensitive" } },
        { error: { contains: search, mode: "insensitive" } },
      ];
    }

    const [logs, total] = await Promise.all([
      prisma.configurationAuditLog.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          adminUser: { select: { id: true, email: true, name: true, role: true } },
          provider: { select: { id: true, name: true, organizationId: true } },
        },
      }),
      prisma.configurationAuditLog.count({ where }),
    ]);

    return NextResponse.json({
      auditLogs: logs,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error: any) {
    console.error("Platform admin get audit logs error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}
