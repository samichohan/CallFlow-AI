// app/api/hcm/branches/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, logHcmAudit } from "@/lib/hcm";
import { updateBranchSchema, validateBody } from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, NotFoundError, DuplicateRecordError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:branches:read");
    const { id } = await params;

    const branch = await prisma.branch.findFirst({
      where: { id, organizationId },
      include: {
        employees: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        _count: { select: { employees: true, jobPostings: true } },
      },
    });
    if (!branch) throw new NotFoundError("Branch", id);

    return NextResponse.json({ branch });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch branch" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:branches:update");
    const { id } = await params;
    const body = await req.json();
    const validation = validateBody(updateBranchSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const existing = await prisma.branch.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("Branch", id);

    const data = validation.data!;
    if (data.name && data.name.trim() !== existing.name) {
      const dup = await prisma.branch.findUnique({
        where: { organizationId_name: { organizationId, name: data.name.trim() } },
      });
      if (dup) throw new DuplicateRecordError("Branch", "name", data.name);
    }

    const branch = await prisma.branch.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.address !== undefined && { address: data.address }),
        ...(data.city !== undefined && { city: data.city }),
        ...(data.state !== undefined && { state: data.state }),
        ...(data.country !== undefined && { country: data.country }),
        ...(data.postalCode !== undefined && { postalCode: data.postalCode }),
        ...(data.phone !== undefined && { phone: data.phone }),
        ...(data.timezone !== undefined && { timezone: data.timezone }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      },
      include: { _count: { select: { employees: true, jobPostings: true } } },
    });

    await logHcmAudit(organizationId, admin.id, "branch.updated", "Branch", branch.id, data);
    return NextResponse.json({ branch });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update branch" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:branches:delete");
    const { id } = await params;

    const existing = await prisma.branch.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("Branch", id);

    await prisma.branch.delete({ where: { id } });
    await logHcmAudit(organizationId, admin.id, "branch.deleted", "Branch", id, { name: existing.name });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to delete branch" }, { status: 500 });
  }
}
