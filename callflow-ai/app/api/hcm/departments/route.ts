// app/api/hcm/departments/route.ts
// HCM Department CRUD API

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { createDepartmentSchema, updateDepartmentSchema, departmentSearchSchema, validateBody, validateQuery } from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/hcm/departments
 * List departments with pagination, search and filters
 */
export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json(
        { error: "UNAUTHENTICATED", message: "Not authenticated" },
        { status: 401 }
      );
    }

    // Check HCM module entitlement
    const tenantContext = await resolveTenantContext(admin.id);
    const entitlement = await enforcePermission(tenantContext, "hcm:departments:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    const tenantPrisma = createTenantPrisma(tenantContext);

    const { searchParams } = new URL(req.url);
    const queryValidation = validateQuery(departmentSearchSchema, Object.fromEntries(searchParams));

    if (!queryValidation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Invalid query parameters", issues: queryValidation.error?.issues },
        { status: 400 }
      );
    }

    const { page = 1, pageSize = 20, q, isActive } = queryValidation.data!;

    const where: any = {
      organizationId: tenantContext.organizationId!,
    };

    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    if (isActive !== undefined) where.isActive = isActive;

    const [departments, total] = await Promise.all([
      tenantPrisma.raw.department.findMany({
        where,
        orderBy: { name: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          head: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
          parent: { select: { id: true, name: true } },
          children: { select: { id: true, name: true } },
          _count: {
            select: {
              employees: true,
              designations: true,
              jobPostings: true,
            },
          },
        },
      }),
      tenantPrisma.raw.department.count({ where }),
    ]);

    return NextResponse.json({
      departments,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error: any) {
    console.error("Get departments error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/hcm/departments
 * Create a new department
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json(
        { error: "UNAUTHENTICATED", message: "Not authenticated" },
        { status: 401 }
      );
    }

    const tenantContext = await resolveTenantContext(admin.id);
    const entitlement = await enforcePermission(tenantContext, "hcm:departments:create");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    const tenantPrisma = createTenantPrisma(tenantContext);

    const body = await req.json();
    const validation = validateBody(createDepartmentSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    // Check if name is unique within organization
    const existing = await tenantPrisma.raw.department.findFirst({
      where: { organizationId: tenantContext.organizationId!, name: data.name },
    });
    if (existing) {
      return NextResponse.json(
        { error: "DUPLICATE_RECORD", message: `Department with name "${data.name}" already exists` },
        { status: 409 }
      );
    }

    // Validate head belongs to same organization
    if (data.headId) {
      const head = await tenantPrisma.raw.employee.findFirst({
        where: { id: data.headId, organizationId: tenantContext.organizationId!, },
      });
      if (!head) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Department head not found in this organization" },
          { status: 400 }
        );
      }
    }

    // Validate parent belongs to same organization
    if (data.parentId) {
      const parent = await tenantPrisma.raw.department.findFirst({
        where: { id: data.parentId, organizationId: tenantContext.organizationId!, },
      });
      if (!parent) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Parent department not found in this organization" },
          { status: 400 }
        );
      }
    }

    const department = await tenantPrisma.raw.department.create({
      data: {
        ...data,
        organizationId: tenantContext.organizationId!,
      },
      include: {
        head: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        parent: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ department }, { status: 201 });
  } catch (error: any) {
    console.error("Create department error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}