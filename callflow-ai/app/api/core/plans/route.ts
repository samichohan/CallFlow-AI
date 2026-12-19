// app/api/core/plans/route.ts
// List available subscription plans

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/core/plans
 * List available plans (super_admin sees all, others see their org's accessible plans)
 */
export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { error: "UNAUTHENTICATED", message: "Not authenticated" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const organizationId = searchParams.get("organizationId");

    // Determine organization context
    let targetOrgId = organizationId;
    if (admin.role !== "super_admin") {
      const membership = await prisma.organizationMember.findFirst({
        where: { userId: admin.id, status: "active" },
      });
      if (!membership) {
        return NextResponse.json({ plans: [] });
      }
      targetOrgId = membership.organizationId;
    }

    const hasAccess =
      admin.role === "super_admin" ||
      (await adminCanAccessOrganization(admin, targetOrgId!));
    if (!hasAccess) {
      return NextResponse.json(
        { error: "FORBIDDEN", message: "Cannot access plans for this organization" },
        { status: 403 }
      );
    }

    const plans = await prisma.plan.findMany({
      include: {
        modules: {
          include: { module: true },
        },
      },
      orderBy: { monthlyPriceCents: "asc" },
    });

    return NextResponse.json({ plans });
  } catch (error: any) {
    console.error("Get plans error:", error);
    if (isAppError(error)) {
      return NextResponse.json(
        serializeError(error, process.env.NODE_ENV === "production"),
        { status: getStatusCode(error) }
      );
    }
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Internal server error" },
      { status: 500 }
    );
  }
}
