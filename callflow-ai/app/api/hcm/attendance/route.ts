// app/api/hcm/attendance/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  requireHcmAccess,
  assertSameOrgEntity,
  normalizeAttendanceDate,
  calculateAttendanceHoursCents,
  logHcmAudit,
} from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError, DuplicateRecordError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createAttendanceSchema = z.object({
  employeeId: z.string().min(1, "Employee ID is required"),
  date: z.string().min(1, "Date is required"),
  checkIn: z.string().datetime().optional().nullable(),
  checkOut: z.string().datetime().optional().nullable(),
  breakMin: z.number().int().min(0).optional().default(0),
  status: z.enum(["present", "absent", "late", "early_departure", "half_day", "holiday", "on_leave"]).optional().default("present"),
});

const patchAttendanceSchema = z.object({
  id: z.string().min(1),
  checkOut: z.string().datetime().optional().nullable(),
  breakMin: z.number().int().min(0).optional(),
  status: z.enum(["present", "absent", "late", "early_departure", "half_day", "holiday", "on_leave"]).optional(),
  correctionRequested: z.boolean().optional(),
  correctionReason: z.string().max(500).optional().nullable(),
  approveCorrection: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:attendance:read");
    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId") || "";
    const date = searchParams.get("date") || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") || "20", 10)));

    const where: any = { organizationId };
    if (employeeId) where.employeeId = employeeId;
    if (date) where.date = normalizeAttendanceDate(date);

    const [attendances, total] = await Promise.all([
      prisma.attendance.findMany({
        where,
        orderBy: { date: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        },
      }),
      prisma.attendance.count({ where }),
    ]);

    return NextResponse.json({
      attendances,
      total,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error: any) {
    console.error("Get attendance error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:attendance:create");
    const body = await req.json();
    const validation = createAttendanceSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    await assertSameOrgEntity("employee", data.employeeId, organizationId, "Employee");

    const normalizedDate = normalizeAttendanceDate(data.date);
    const duplicate = await prisma.attendance.findUnique({
      where: {
        organizationId_employeeId_date: {
          organizationId,
          employeeId: data.employeeId,
          date: normalizedDate,
        },
      },
    });
    if (duplicate) {
      throw new DuplicateRecordError("Attendance", "date", normalizedDate.toISOString().slice(0, 10));
    }

    const policy = await prisma.attendancePolicy.findFirst({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
    });
    const checkInDate = data.checkIn ? new Date(data.checkIn) : null;
    const checkOutDate = data.checkOut ? new Date(data.checkOut) : null;
    const { workHoursCents, overtimeHoursCents } = calculateAttendanceHoursCents(
      checkInDate,
      checkOutDate,
      data.breakMin,
      policy?.workHoursPerDay ?? 8
    );

    const attendance = await prisma.attendance.create({
      data: {
        organizationId,
        employeeId: data.employeeId,
        date: normalizedDate,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        breakMin: data.breakMin,
        workHoursCents,
        overtimeHoursCents,
        status: data.status,
      },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
      },
    });

    await logHcmAudit(organizationId, admin.id, "attendance.created", "Attendance", attendance.id, {
      employeeId: data.employeeId,
      date: normalizedDate.toISOString().slice(0, 10),
    });

    return NextResponse.json({ attendance }, { status: 201 });
  } catch (error: any) {
    console.error("Create attendance error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:attendance:create");
    const body = await req.json();
    const validation = patchAttendanceSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { id, checkOut, breakMin, status, correctionRequested, correctionReason, approveCorrection } = validation.data;
    const existing = await prisma.attendance.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("Attendance", id);

    const policy = await prisma.attendancePolicy.findFirst({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
    });

    const nextCheckOut = checkOut !== undefined ? (checkOut ? new Date(checkOut) : null) : existing.checkOut;
    const nextBreakMin = breakMin !== undefined ? breakMin : existing.breakMin;
    const { workHoursCents, overtimeHoursCents } = calculateAttendanceHoursCents(
      existing.checkIn,
      nextCheckOut,
      nextBreakMin,
      policy?.workHoursPerDay ?? 8
    );

    const attendance = await prisma.attendance.update({
      where: { id },
      data: {
        ...(checkOut !== undefined && { checkOut: nextCheckOut }),
        ...(breakMin !== undefined && { breakMin: nextBreakMin }),
        ...(status !== undefined && { status }),
        ...(correctionRequested !== undefined && { correctionRequested }),
        ...(correctionReason !== undefined && { correctionReason }),
        ...(approveCorrection && {
          correctionRequested: false,
          correctionApprovedBy: admin.id,
          correctionApprovedAt: new Date(),
        }),
        workHoursCents,
        overtimeHoursCents,
      },
    });

    await logHcmAudit(organizationId, admin.id, "attendance.updated", "Attendance", id, validation.data);
    return NextResponse.json({ attendance });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update attendance" }, { status: 500 });
  }
}
