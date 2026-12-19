// app/api/hcm/stats/route.ts
// HCM Dashboard Statistics

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json(
        { error: "UNAUTHENTICATED", message: "Not authenticated" },
        { status: 401 }
      );
    }

    const tenantContext = await resolveTenantContext(admin.id);
    const entitlement = await enforcePermission(tenantContext, "hcm:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    const tenantPrisma = createTenantPrisma(tenantContext);

    const [
      totalEmployees,
      activeEmployees,
      departments,
      designations,
      branches,
      pendingLeaveRequests,
      expiringContracts,
    ] = await Promise.all([
      tenantPrisma.raw.employee.count({ where: { organizationId: tenantContext.organizationId!, } }),
      tenantPrisma.raw.employee.count({ where: { organizationId: tenantContext.organizationId!, isActive: true } }),
      tenantPrisma.raw.department.count({ where: { organizationId: tenantContext.organizationId!, isActive: true } }),
      tenantPrisma.raw.designation.count({ where: { organizationId: tenantContext.organizationId!, isActive: true } }),
      tenantPrisma.raw.branch.count({ where: { organizationId: tenantContext.organizationId!, isActive: true } }),
      tenantPrisma.raw.leaveRequest.count({ where: { organizationId: tenantContext.organizationId!, status: "pending" } }),
      tenantPrisma.raw.employee.count({
        where: {
          organizationId: tenantContext.organizationId!,
          isActive: true,
          terminationDate: { not: null, lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }, // Within 30 days
        },
      }),
    ]);

    return NextResponse.json({
      totalEmployees,
      activeEmployees,
      departments,
      designations,
      branches,
      pendingLeaveRequests,
      expiringContracts,
    });
  } catch (error: any) {
    console.error("Get HCM stats error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}