// app/api/hcm/designations/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, assertSameOrgEntity, logHcmAudit } from "@/lib/hcm";
import { createDesignationSchema, designationSearchSchema, validateBody, validateQuery } from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, DuplicateRecordError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:designations:read");
    const { searchParams } = new URL(req.url);
    const queryValidation = validateQuery(designationSearchSchema, Object.fromEntries(searchParams));
    if (!queryValidation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Invalid query parameters", issues: queryValidation.error?.issues },
        { status: 400 }
      );
    }

    const { page = 1, pageSize = 50, q, departmentId, isActive } = queryValidation.data!;
    const where: any = { organizationId };
    if (q) where.name = { contains: q, mode: "insensitive" };
    if (departmentId) where.departmentId = departmentId;
    if (isActive !== undefined) where.isActive = isActive;

    const [designations, total] = await Promise.all([
      prisma.designation.findMany({
        where,
        orderBy: [{ level: "asc" }, { name: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          department: { select: { id: true, name: true } },
          _count: { select: { employees: true, jobPostings: true } },
        },
      }),
      prisma.designation.count({ where }),
    ]);

    return NextResponse.json({
      designations,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: error.message || "Failed to fetch designations" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:designations:create");
    const body = await req.json();
    const validation = validateBody(createDesignationSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const { name, level, departmentId } = validation.data!;
    await assertSameOrgEntity("department", departmentId, organizationId, "Department");

    const existing = await prisma.designation.findUnique({
      where: { organizationId_name: { organizationId, name: name.trim() } },
    });
    if (existing) {
      throw new DuplicateRecordError("Designation", "name", name);
    }

    const designation = await prisma.designation.create({
      data: {
        organizationId,
        name: name.trim(),
        level: level ?? null,
        departmentId: departmentId || null,
      },
      include: {
        department: { select: { id: true, name: true } },
        _count: { select: { employees: true, jobPostings: true } },
      },
    });

    await logHcmAudit(organizationId, admin.id, "designation.created", "Designation", designation.id, { name: designation.name });
    return NextResponse.json({ designation }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: error.message || "Failed to create designation" }, { status: 500 });
  }
}
