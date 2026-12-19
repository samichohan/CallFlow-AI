// app/api/hcm/branches/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, logHcmAudit } from "@/lib/hcm";
import { createBranchSchema, branchSearchSchema, validateBody, validateQuery } from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, DuplicateRecordError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:branches:read");
    const { searchParams } = new URL(req.url);
    const queryValidation = validateQuery(branchSearchSchema, Object.fromEntries(searchParams));
    if (!queryValidation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Invalid query parameters", issues: queryValidation.error?.issues },
        { status: 400 }
      );
    }

    const { page = 1, pageSize = 50, q, isActive } = queryValidation.data!;
    const where: any = { organizationId };
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
        { country: { contains: q, mode: "insensitive" } },
      ];
    }
    if (isActive !== undefined) where.isActive = isActive;

    const [branches, total] = await Promise.all([
      prisma.branch.findMany({
        where,
        orderBy: { name: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { _count: { select: { employees: true, jobPostings: true } } },
      }),
      prisma.branch.count({ where }),
    ]);

    return NextResponse.json({
      branches,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch branches" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:branches:create");
    const body = await req.json();
    const validation = validateBody(createBranchSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;
    const existing = await prisma.branch.findUnique({
      where: { organizationId_name: { organizationId, name: data.name.trim() } },
    });
    if (existing) throw new DuplicateRecordError("Branch", "name", data.name);

    const branch = await prisma.branch.create({
      data: {
        organizationId,
        name: data.name.trim(),
        address: data.address,
        city: data.city,
        state: data.state,
        country: data.country,
        postalCode: data.postalCode,
        phone: data.phone,
        timezone: data.timezone || "UTC",
      },
      include: { _count: { select: { employees: true, jobPostings: true } } },
    });

    await logHcmAudit(organizationId, admin.id, "branch.created", "Branch", branch.id, { name: branch.name });
    return NextResponse.json({ branch }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create branch" }, { status: 500 });
  }
}
