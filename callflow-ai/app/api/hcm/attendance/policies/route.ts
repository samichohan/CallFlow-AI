// app/api/hcm/attendance/policies/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createPolicySchema = z.object({
  name: z.string().min(1).max(120),
  workHoursPerDay: z.number().min(1).max(24).default(8),
  workDaysPerWeek: z.number().int().min(1).max(7).default(5),
  lateThresholdMin: z.number().int().min(0).max(240).default(15),
  earlyDepartureThresholdMin: z.number().int().min(0).max(240).default(15),
  overtimeMinHours: z.number().min(0).max(12).default(0),
});

export async function GET() {
  try {
    const { organizationId } = await requireHcmAccess("hcm:policies:read");
    const policies = await prisma.attendancePolicy.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ policies });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch attendance policies" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:policies:create");
    const body = await req.json();
    const validation = createPolicySchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const policy = await prisma.attendancePolicy.create({
      data: { organizationId, ...validation.data },
    });

    await logHcmAudit(organizationId, admin.id, "attendance_policy.created", "AttendancePolicy", policy.id, { name: policy.name });
    return NextResponse.json({ policy }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create attendance policy" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:policies:create");
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "Policy id is required" }, { status: 400 });
    }
    const existing = await prisma.attendancePolicy.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("AttendancePolicy", id);

    await prisma.attendancePolicy.delete({ where: { id } });
    await logHcmAudit(organizationId, admin.id, "attendance_policy.deleted", "AttendancePolicy", id, { name: existing.name });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to delete attendance policy" }, { status: 500 });
  }
}
