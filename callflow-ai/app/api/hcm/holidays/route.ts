// app/api/hcm/holidays/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, normalizeAttendanceDate, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createHolidaySchema = z.object({
  name: z.string().min(1).max(120),
  date: z.string().min(1),
  isRecurring: z.boolean().optional().default(false),
  description: z.string().max(500).optional().nullable(),
  isPaid: z.boolean().optional().default(true),
});

export async function GET() {
  try {
    const { organizationId } = await requireHcmAccess("hcm:holidays:read");
    const holidays = await prisma.holiday.findMany({
      where: { organizationId },
      orderBy: { date: "asc" },
    });
    return NextResponse.json({ holidays });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch holidays" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:holidays:create");
    const body = await req.json();
    const validation = createHolidaySchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    const holiday = await prisma.holiday.create({
      data: {
        organizationId,
        name: data.name.trim(),
        date: normalizeAttendanceDate(data.date),
        isRecurring: data.isRecurring,
        description: data.description || null,
        isPaid: data.isPaid,
      },
    });

    await logHcmAudit(organizationId, admin.id, "holiday.created", "Holiday", holiday.id, { name: holiday.name });
    return NextResponse.json({ holiday }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create holiday" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:holidays:create");
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "Holiday id is required" }, { status: 400 });
    }
    const existing = await prisma.holiday.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("Holiday", id);

    await prisma.holiday.delete({ where: { id } });
    await logHcmAudit(organizationId, admin.id, "holiday.deleted", "Holiday", id, { name: existing.name });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to delete holiday" }, { status: 500 });
  }
}
