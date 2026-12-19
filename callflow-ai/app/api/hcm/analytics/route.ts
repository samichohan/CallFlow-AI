// app/api/hcm/analytics/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, getOrganizationCurrency } from "@/lib/hcm";
import { enforcePermission } from "@/lib/entitlements";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { tenantContext, organizationId } = await requireHcmAccess("hcm:employees:read");
    const canViewPayroll = (await enforcePermission(tenantContext, "hcm:payroll:read")).allowed;
    const currency = await getOrganizationCurrency(organizationId);

    const [
      totalEmployees,
      activeEmployees,
      onLeaveEmployees,
      departmentsCount,
      openJobsCount,
      pendingApplicationsCount,
      pendingLeaveCount,
      recentAttendanceCount,
      departments,
      latestPayroll,
    ] = await Promise.all([
      prisma.employee.count({ where: { organizationId } }),
      prisma.employee.count({ where: { organizationId, employmentStatus: "active" } }),
      prisma.employee.count({ where: { organizationId, employmentStatus: "on_leave" } }),
      prisma.department.count({ where: { organizationId, isActive: true } }),
      prisma.jobPosting.count({ where: { organizationId, status: "published" } }),
      prisma.jobApplication.count({ where: { organizationId, status: { in: ["applied", "screening", "interviewed"] } } }),
      prisma.leaveRequest.count({ where: { organizationId, status: "pending" } }),
      prisma.attendance.count({
        where: {
          organizationId,
          date: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
      }),
      prisma.department.findMany({
        where: { organizationId, isActive: true },
        select: {
          id: true,
          name: true,
          _count: { select: { employees: true } },
        },
        orderBy: { name: "asc" },
      }),
      canViewPayroll
        ? prisma.payrollPeriod.findFirst({
            where: { organizationId, status: { in: ["completed", "locked"] } },
            orderBy: { payDate: "desc" },
            select: {
              id: true,
              name: true,
              status: true,
              totalGrossCents: true,
              totalNetCents: true,
              totalDeductionsCents: true,
              employeeCount: true,
              payDate: true,
            },
          })
        : Promise.resolve(null),
    ]);

    return NextResponse.json({
      currency,
      summary: {
        totalEmployees,
        activeEmployees,
        onLeaveEmployees,
        departmentsCount,
        openJobsCount,
        pendingApplicationsCount,
        pendingLeaveCount,
        recentAttendanceCount,
      },
      departments: departments.map((d) => ({
        id: d.id,
        name: d.name,
        employeeCount: d._count.employees,
      })),
      latestPayroll,
    });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to load HCM analytics" }, { status: 500 });
  }
}
