// app/api/hcm/leaves/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, assertSameOrgEntity, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, AppError, ErrorCode } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createLeaveTypeSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  annualAllowance: z.number().min(0).optional().default(0),
  carryOverAllowed: z.boolean().optional().default(false),
  maxCarryOver: z.number().min(0).optional().nullable(),
  requiresApproval: z.boolean().optional().default(true),
  paid: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
});

const createLeaveRequestSchema = z.object({
  employeeId: z.string().min(1, "Employee ID is required"),
  leaveTypeId: z.string().min(1, "Leave Type ID is required"),
  leaveBalanceId: z.string().min(1).optional().nullable(),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  days: z.number().positive(),
  reason: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:leave:read");
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "leaveTypes";
    const employeeId = searchParams.get("employeeId") || "";

    if (type === "leaveTypes") {
      const [items, total] = await Promise.all([
        prisma.leaveType.findMany({ where: { organizationId }, orderBy: { name: "asc" } }),
        prisma.leaveType.count({ where: { organizationId } }),
      ]);
      return NextResponse.json({ leaveTypes: items, total });
    }

    if (type === "leaveRequests") {
      const where: any = { organizationId };
      if (employeeId) where.employeeId = employeeId;
      const [items, total] = await Promise.all([
        prisma.leaveRequest.findMany({
          where,
          orderBy: { createdAt: "desc" },
          include: {
            employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
            leaveType: { select: { id: true, name: true } },
          },
        }),
        prisma.leaveRequest.count({ where }),
      ]);
      return NextResponse.json({ leaveRequests: items, total });
    }

    if (type === "leaveBalances") {
      const where: any = { organizationId };
      if (employeeId) where.employeeId = employeeId;
      const items = await prisma.leaveBalance.findMany({
        where,
        include: {
          employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
          leaveType: { select: { id: true, name: true, paid: true } },
        },
        orderBy: [{ year: "desc" }],
      });
      return NextResponse.json({ leaveBalances: items });
    }

    return NextResponse.json({ error: "VALIDATION_ERROR", message: "Invalid type parameter" }, { status: 400 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch leave data" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:leave:create");
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "leaveRequest";
    const body = await req.json();

    if (type === "leaveType") {
      const validation = createLeaveTypeSchema.safeParse(body);
      if (!validation.success) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
          { status: 400 }
        );
      }
      const leaveType = await prisma.leaveType.create({
        data: { organizationId, ...validation.data },
      });
      await logHcmAudit(organizationId, admin.id, "leave_type.created", "LeaveType", leaveType.id, { name: leaveType.name });
      return NextResponse.json({ leaveType }, { status: 201 });
    }

    const validation = createLeaveRequestSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
      throw new AppError("End date must be on or after start date", { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });
    }

    await assertSameOrgEntity("employee", data.employeeId, organizationId, "Employee");
    const leaveType = await assertSameOrgEntity("leaveType", data.leaveTypeId, organizationId, "LeaveType");

    // Check overlapping pending/approved leave requests
    const overlapping = await prisma.leaveRequest.findFirst({
      where: {
        organizationId,
        employeeId: data.employeeId,
        status: { in: ["pending", "approved"] },
        startDate: { lte: end },
        endDate: { gte: start },
      },
    });
    if (overlapping) {
      throw new AppError("Overlapping leave request already exists for this date range", {
        statusCode: 409,
        code: ErrorCode.DUPLICATE_RECORD,
      });
    }

    const year = start.getUTCFullYear();
    const leaveRequest = await prisma.$transaction(async (tx) => {
      let balance = data.leaveBalanceId
        ? await tx.leaveBalance.findFirst({ where: { id: data.leaveBalanceId, organizationId, employeeId: data.employeeId } })
        : await tx.leaveBalance.findUnique({
            where: {
              organizationId_employeeId_leaveTypeId_year: {
                organizationId,
                employeeId: data.employeeId,
                leaveTypeId: data.leaveTypeId,
                year,
              },
            },
          });

      if (!balance && leaveType && leaveType.annualAllowance > 0) {
        balance = await tx.leaveBalance.create({
          data: {
            organizationId,
            employeeId: data.employeeId,
            leaveTypeId: data.leaveTypeId,
            year,
            totalAllowance: leaveType.annualAllowance,
          },
        });
      }

      if (balance) {
        const available = balance.totalAllowance + balance.carriedOver - balance.usedAllowance - balance.pendingAllowance;
        if (available < data.days) {
          throw new AppError(`Insufficient leave balance (available: ${available}, requested: ${data.days})`, {
            statusCode: 400,
            code: ErrorCode.VALIDATION_ERROR,
          });
        }

        await tx.leaveBalance.update({
          where: { id: balance.id },
          data: { pendingAllowance: { increment: data.days } },
        });
      }

      return tx.leaveRequest.create({
        data: {
          organizationId,
          employeeId: data.employeeId,
          leaveTypeId: data.leaveTypeId,
          leaveBalanceId: balance?.id || null,
          startDate: start,
          endDate: end,
          days: data.days,
          reason: data.reason || null,
        },
        include: {
          employee: { select: { id: true, firstName: true, lastName: true } },
          leaveType: { select: { id: true, name: true } },
        },
      });
    });

    await logHcmAudit(organizationId, admin.id, "leave_request.created", "LeaveRequest", leaveRequest.id, {
      employeeId: data.employeeId,
      days: data.days,
    });
    return NextResponse.json({ leaveRequest }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: error.message || "Failed to create leave" }, { status: 500 });
  }
}
