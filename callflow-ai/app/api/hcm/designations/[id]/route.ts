// app/api/hcm/designations/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, assertSameOrgEntity, logHcmAudit } from "@/lib/hcm";
import { updateDesignationSchema, validateBody } from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, NotFoundError, DuplicateRecordError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:designations:read");
    const { id } = await params;

    const designation = await prisma.designation.findFirst({
      where: { id, organizationId },
      include: {
        department: { select: { id: true, name: true } },
        employees: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        _count: { select: { employees: true, jobPostings: true } },
      },
    });
    if (!designation) throw new NotFoundError("Designation", id);

    return NextResponse.json({ designation });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch designation" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:designations:update");
    const { id } = await params;
    const body = await req.json();
    const validation = validateBody(updateDesignationSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const existing = await prisma.designation.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("Designation", id);

    const data = validation.data!;
    if (data.departmentId) {
      await assertSameOrgEntity("department", data.departmentId, organizationId, "Department");
    }
    if (data.name && data.name.trim() !== existing.name) {
      const dup = await prisma.designation.findUnique({
        where: { organizationId_name: { organizationId, name: data.name.trim() } },
      });
      if (dup) throw new DuplicateRecordError("Designation", "name", data.name);
    }

    const designation = await prisma.designation.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.level !== undefined && { level: data.level }),
        ...(data.departmentId !== undefined && { departmentId: data.departmentId || null }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      },
      include: {
        department: { select: { id: true, name: true } },
        _count: { select: { employees: true, jobPostings: true } },
      },
    });

    await logHcmAudit(organizationId, admin.id, "designation.updated", "Designation", designation.id, data);
    return NextResponse.json({ designation });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update designation" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:designations:delete");
    const { id } = await params;

    const existing = await prisma.designation.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("Designation", id);

    await prisma.designation.delete({ where: { id } });
    await logHcmAudit(organizationId, admin.id, "designation.deleted", "Designation", id, { name: existing.name });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to delete designation" }, { status: 500 });
  }
}
