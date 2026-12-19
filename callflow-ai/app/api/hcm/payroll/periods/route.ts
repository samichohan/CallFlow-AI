// app/api/hcm/payroll/periods/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, resolveCurrentEmployee, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, AppError, ErrorCode } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createPeriodSchema = z.object({
  name: z.string().min(1).max(120),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  payDate: z.string().min(1),
});

export async function GET() {
  try {
    const { organizationId } = await requireHcmAccess("hcm:payroll:read");
    const periods = await prisma.payrollPeriod.findMany({
      where: { organizationId },
      orderBy: { startDate: "desc" },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { records: true } },
      },
    });
    return NextResponse.json({ periods });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch payroll periods" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:payroll:create");
    const body = await req.json();
    const validation = createPeriodSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { name, startDate, endDate, payDate } = validation.data;
    const start = new Date(startDate);
    const end = new Date(endDate);
    const pay = new Date(payDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || isNaN(pay.getTime()) || end < start) {
      throw new AppError("Invalid payroll period dates", { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });
    }

    let creator = await resolveCurrentEmployee(organizationId, admin);
    if (!creator) {
      creator = await prisma.employee.findFirst({ where: { organizationId }, orderBy: { createdAt: "asc" } });
    }
    if (!creator) {
      throw new AppError("At least one employee record is required to create a payroll period", {
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
      });
    }

    const period = await prisma.payrollPeriod.create({
      data: {
        organizationId,
        name: name.trim(),
        startDate: start,
        endDate: end,
        payDate: pay,
        createdById: creator.id,
      },
    });

    await logHcmAudit(organizationId, admin.id, "payroll_period.created", "PayrollPeriod", period.id, { name: period.name });
    return NextResponse.json({ period }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create payroll period" }, { status: 500 });
  }
}
