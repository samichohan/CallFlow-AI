// app/api/hcm/departments/[id]/route.ts
// HCM Department single item API

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { updateDepartmentSchema, validateBody } from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, AppError, ErrorCode, ForbiddenError, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

async function getTenantPrisma() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    throw new AppError("Not authenticated", { statusCode: 401, code: ErrorCode.UNAUTHENTICATED });
  }
  const tenantContext = await resolveTenantContext(admin.id);
  return { tenantContext, tenantPrisma: createTenantPrisma(tenantContext) };
}

/**
 * GET /api/hcm/departments/[id]
 * Get department details
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    // Check HCM module entitlement
    const entitlement = await enforcePermission(tenantContext, "hcm:departments:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    const department = await tenantPrisma.raw.department.findFirst({
      where: { id, organizationId: tenantContext.organizationId!, },
      include: {
        head: { select: { id: true, firstName: true, lastName: true, employeeId: true, email: true } },
        parent: { select: { id: true, name: true } },
        children: { select: { id: true, name: true, isActive: true } },
        employees: { select: { id: true, firstName: true, lastName: true, employeeId: true, employmentStatus: true } },
        designations: { select: { id: true, name: true, level: true } },
        _count: {
          select: {
            employees: true,
            designations: true,
            jobPostings: true,
          },
        },
      },
    });

    if (!department) {
      throw new NotFoundError("Department", id);
    }

    return NextResponse.json({ department });
  } catch (error: any) {
    console.error("Get department error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/hcm/departments/[id]
 * Update department
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    // Check HCM module entitlement
    const entitlement = await enforcePermission(tenantContext, "hcm:departments:update");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    // Check if department exists and belongs to organization
    const existingDepartment = await tenantPrisma.raw.department.findFirst({
      where: { id, organizationId: tenantContext.organizationId!, },
    });

    if (!existingDepartment) {
      throw new NotFoundError("Department", id);
    }

    const body = await req.json();
    const validation = validateBody(updateDepartmentSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    // Check if name is unique within organization (if being changed)
    if (data.name && data.name !== existingDepartment.name) {
      const existing = await tenantPrisma.raw.department.findFirst({
        where: { organizationId: tenantContext.organizationId!, name: data.name, id: { not: id } },
      });
      if (existing) {
        return NextResponse.json(
          { error: "DUPLICATE_RECORD", message: `Department with name "${data.name}" already exists` },
          { status: 409 }
        );
      }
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

    // Validate parent belongs to same organization and is not self
    if (data.parentId) {
      if (data.parentId === id) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Department cannot be its own parent" },
          { status: 400 }
        );
      }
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

    // Prepare update data
    const updateData: any = { ...data };
    Object.keys(updateData).forEach(key => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });

    const department = await tenantPrisma.raw.department.update({
      where: { id },
      data: updateData,
      include: {
        head: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        parent: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ department });
  } catch (error: any) {
    console.error("Update department error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/hcm/departments/[id]
 * Delete department (soft delete by setting isActive=false)
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    // Check HCM module entitlement
    const entitlement = await enforcePermission(tenantContext, "hcm:departments:delete");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    // Check if department exists and belongs to organization
    const existingDepartment = await tenantPrisma.raw.department.findFirst({
      where: { id, organizationId: tenantContext.organizationId!, },
    });

    if (!existingDepartment) {
      throw new NotFoundError("Department", id);
    }

    // Check if department has employees
    const employeeCount = await tenantPrisma.raw.employee.count({
      where: { departmentId: id, organizationId: tenantContext.organizationId!, },
    });

    if (employeeCount > 0) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: `Cannot delete department with ${employeeCount} employees. Reassign employees first.` },
        { status: 400 }
      );
    }

    // Check if department has child departments
    const childCount = await tenantPrisma.raw.department.count({
      where: { parentId: id, organizationId: tenantContext.organizationId!, },
    });

    if (childCount > 0) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: `Cannot delete department with ${childCount} sub-departments. Reassign or delete them first.` },
        { status: 400 }
      );
    }

    // Soft delete - set isActive to false
    await tenantPrisma.raw.department.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json({ message: "Department deactivated successfully" });
  } catch (error: any) {
    console.error("Delete department error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}