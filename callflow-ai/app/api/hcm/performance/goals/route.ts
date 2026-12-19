// app/api/hcm/performance/goals/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, assertSameOrgEntity, resolveCurrentEmployee, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError, AppError, ErrorCode } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createGoalSchema = z.object({
  employeeId: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().optional().nullable(),
  category: z.string().max(80).optional().nullable(),
  startDate: z.string().min(1),
  endDate: z.string().optional().nullable(),
  targetValue: z.string().max(100).optional().nullable(),
  weight: z.number().min(0).max(10).optional().default(1.0),
});

const updateGoalSchema = z.object({
  id: z.string().min(1),
  actualValue: z.string().max(100).optional().nullable(),
  progress: z.number().int().min(0).max(100).optional(),
  status: z.enum(["active", "completed", "cancelled", "on_hold"]).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:performance:read");
    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId") || "";

    const where: any = { organizationId };
    if (employeeId) where.employeeId = employeeId;

    const goals = await prisma.employeeGoal.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    return NextResponse.json({ goals });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch goals" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:performance:create");
    const body = await req.json();
    const validation = createGoalSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    await assertSameOrgEntity("employee", data.employeeId, organizationId, "Employee");

    let creator = await resolveCurrentEmployee(organizationId, admin);
    if (!creator) creator = await prisma.employee.findFirst({ where: { id: data.employeeId, organizationId } });
    if (!creator) throw new AppError("Creator employee not found", { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });

    const goal = await prisma.employeeGoal.create({
      data: {
        organizationId,
        employeeId: data.employeeId,
        title: data.title.trim(),
        description: data.description || null,
        category: data.category || null,
        startDate: new Date(data.startDate),
        endDate: data.endDate ? new Date(data.endDate) : null,
        targetValue: data.targetValue || null,
        weight: data.weight,
        createdById: creator.id,
      },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
      },
    });

    await logHcmAudit(organizationId, admin.id, "employee_goal.created", "EmployeeGoal", goal.id, { title: goal.title });
    return NextResponse.json({ goal }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create goal" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:performance:update");
    const body = await req.json();
    const validation = updateGoalSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { id, ...updates } = validation.data;
    const existing = await prisma.employeeGoal.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("EmployeeGoal", id);

    const goal = await prisma.employeeGoal.update({ where: { id }, data: updates });
    await logHcmAudit(organizationId, admin.id, "employee_goal.updated", "EmployeeGoal", id, updates);
    return NextResponse.json({ goal });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update goal" }, { status: 500 });
  }
}
