// app/api/hcm/self-service/route.ts
// Employee Self-Service API — strictly derives employee identity from server-side session

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, resolveCurrentEmployee, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const selfUpdateSchema = z.object({
  preferredName: z.string().max(100).optional().nullable(),
  personalEmail: z.string().email().optional().nullable(),
  personalPhone: z.string().max(30).optional().nullable(),
  emergencyContactName: z.string().max(100).optional().nullable(),
  emergencyContactPhone: z.string().max(30).optional().nullable(),
  emergencyContactRelation: z.string().max(50).optional().nullable(),
  address: z.any().optional(),
});

export async function GET() {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:self_service:read");
    const employee = await resolveCurrentEmployee(organizationId, admin);

    if (!employee) {
      return NextResponse.json({
        linked: false,
        message: "No employee profile linked to your user account.",
      });
    }

    const [profile, leaveBalances, leaveRequests, attendances, payslips, goals, notifications] =
      await Promise.all([
        prisma.employee.findFirst({
          where: { id: employee.id, organizationId },
          include: {
            department: { select: { id: true, name: true } },
            designation: { select: { id: true, name: true } },
            branch: { select: { id: true, name: true, timezone: true } },
            manager: { select: { id: true, firstName: true, lastName: true, workEmail: true } },
          },
        }),
        prisma.leaveBalance.findMany({
          where: { organizationId, employeeId: employee.id },
          include: { leaveType: { select: { id: true, name: true, paid: true } } },
          orderBy: { year: "desc" },
        }),
        prisma.leaveRequest.findMany({
          where: { organizationId, employeeId: employee.id },
          include: { leaveType: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
        prisma.attendance.findMany({
          where: { organizationId, employeeId: employee.id },
          orderBy: { date: "desc" },
          take: 30,
        }),
        prisma.payslip.findMany({
          where: { organizationId, employeeId: employee.id },
          orderBy: { generatedAt: "desc" },
          take: 12,
        }),
        prisma.employeeGoal.findMany({
          where: { organizationId, employeeId: employee.id },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
        prisma.hRNotification.findMany({
          where: {
            organizationId,
            OR: [{ employeeId: employee.id }, { employeeId: null }],
          },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
      ]);

    return NextResponse.json({
      linked: true,
      profile,
      leaveBalances,
      leaveRequests,
      attendances,
      payslips,
      goals,
      notifications,
    });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to load self-service data" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:self_service:read");
    const employee = await resolveCurrentEmployee(organizationId, admin);
    if (!employee) throw new NotFoundError("Employee profile for current user");

    const body = await req.json();
    const validation = selfUpdateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    const updated = await prisma.employee.update({
      where: { id: employee.id },
      data: {
        ...(data.preferredName !== undefined && { preferredName: data.preferredName }),
        ...(data.personalEmail !== undefined && { personalEmail: data.personalEmail }),
        ...(data.personalPhone !== undefined && { personalPhone: data.personalPhone }),
        ...(data.emergencyContactName !== undefined && { emergencyContactName: data.emergencyContactName }),
        ...(data.emergencyContactPhone !== undefined && { emergencyContactPhone: data.emergencyContactPhone }),
        ...(data.emergencyContactRelation !== undefined && { emergencyContactRelation: data.emergencyContactRelation }),
        ...(data.address !== undefined && { address: data.address }),
      },
    });

    await logHcmAudit(organizationId, admin.id, "employee.self_service_updated", "Employee", employee.id, {
      fields: Object.keys(data),
    });

    return NextResponse.json({ profile: updated });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update self-service profile" }, { status: 500 });
  }
}
