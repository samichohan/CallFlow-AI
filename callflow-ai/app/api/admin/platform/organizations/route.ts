// app/api/admin/platform/organizations/route.ts
// Platform Super Admin - Organization overview and management

import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/platform/organizations
 * Platform admin organization listing with filters
 */
export async function GET(req: NextRequest) {
  try {
    await requireSuperAdmin();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = Math.min(parseInt(searchParams.get("pageSize") || "20", 10), 100);
    const status = searchParams.get("status");
    const search = searchParams.get("search");
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortOrder = searchParams.get("sortOrder") || "desc";

    const where: any = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { slug: { contains: search, mode: "insensitive" } },
      ];
    }

    const [organizations, total, allModules] = await Promise.all([
      prisma.organization.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          _count: {
            select: {
              members: true,
              customers: true,
              subscriptions: true,
            },
          },
          subscriptions: {
            include: {
              plan: true,
              items: { include: { module: true } },
            },
            where: { status: { in: ["trialing", "active", "past_due"] } },
          },
          billingCustomer: true,
        },
      }),
      prisma.organization.count({ where }),
      prisma.module.findMany({ orderBy: { key: "asc" } }),
    ]);

    return NextResponse.json({
      organizations,
      modules: allModules,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error: any) {
    console.error("Platform admin get organizations error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}