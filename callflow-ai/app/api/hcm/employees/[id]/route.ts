// app/api/hcm/employees/[id]/route.ts
// HCM Employee single item API

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { updateEmployeeSchema, validateBody } from "@/lib/validation";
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
 * GET /api/hcm/employees/[id]
 * Get employee details
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    // Check HCM module entitlement
    const entitlement = await enforcePermission(tenantContext, "hcm:employees:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    const employee = await tenantPrisma.raw.employee.findFirst({
      where: { id, organizationId: tenantContext.organizationId!, },
      include: {
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        manager: { select: { id: true, firstName: true, lastName: true, email: true } },
        user: { select: { id: true, email: true, name: true } },
        directReports: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        _count: {
          select: {
            directReports: true,
            leaveRequests: true,
            attendances: true,
            documents: true,
            performanceReviews: true,
            goals: true,
            payrollRecords: true,
          },
        },
      },
    });

    if (!employee) {
      throw new NotFoundError("Employee", id);
    }

    return NextResponse.json({ employee });
  } catch (error: any) {
    console.error("Get employee error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/hcm/employees/[id]
 * Update employee
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    // Check HCM module entitlement
    const entitlement = await enforcePermission(tenantContext, "hcm:employees:update");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    // Check if employee exists and belongs to organization
    const existingEmployee = await tenantPrisma.raw.employee.findFirst({
      where: { id, organizationId: tenantContext.organizationId!, },
    });

    if (!existingEmployee) {
      throw new NotFoundError("Employee", id);
    }

    const body = await req.json();
    const validation = validateBody(updateEmployeeSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    // Check if employeeId is unique within organization (if being changed)
    if (data.employeeId && data.employeeId !== existingEmployee.employeeId) {
      const existingEmployeeId = await tenantPrisma.raw.employee.findFirst({
        where: { organizationId: tenantContext.organizationId!, employeeId: data.employeeId, id: { not: id } },
      });
      if (existingEmployeeId) {
        return NextResponse.json(
          { error: "DUPLICATE_RECORD", message: `Employee with ID "${data.employeeId}" already exists` },
          { status: 409 }
        );
      }
    }

    // Check if userId is unique within organization (if being changed)
    if (data.userId && data.userId !== existingEmployee.userId) {
      const existingUser = await tenantPrisma.raw.employee.findFirst({
        where: { organizationId: tenantContext.organizationId!, userId: data.userId, id: { not: id } },
      });
      if (existingUser) {
        return NextResponse.json(
          { error: "DUPLICATE_RECORD", message: "Employee with this user already exists" },
          { status: 409 }
        );
      }
    }

    // Check if email is unique within organization (if being changed)
    if (data.email && data.email !== existingEmployee.email) {
      const existingEmail = await tenantPrisma.raw.employee.findFirst({
        where: { organizationId: tenantContext.organizationId!, email: data.email, id: { not: id } },
      });
      if (existingEmail) {
        return NextResponse.json(
          { error: "DUPLICATE_RECORD", message: `Employee with email "${data.email}" already exists` },
          { status: 409 }
        );
      }
    }

    // Validate related entities belong to same organization
    if (data.departmentId) {
      const dept = await tenantPrisma.raw.department.findFirst({
        where: { id: data.departmentId, organizationId: tenantContext.organizationId!, },
      });
      if (!dept) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Department not found in this organization" },
          { status: 400 }
        );
      }
    }

    if (data.designationId) {
      const desig = await tenantPrisma.raw.designation.findFirst({
        where: { id: data.designationId, organizationId: tenantContext.organizationId!, },
      });
      if (!desig) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Designation not found in this organization" },
          { status: 400 }
        );
      }
    }

    if (data.branchId) {
      const branch = await tenantPrisma.raw.branch.findFirst({
        where: { id: data.branchId, organizationId: tenantContext.organizationId!, },
      });
      if (!branch) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Branch not found in this organization" },
          { status: 400 }
        );
      }
    }

    if (data.managerId) {
      const manager = await tenantPrisma.raw.employee.findFirst({
        where: { AND: [{ id: data.managerId }, { organizationId: tenantContext.organizationId! }, { id: { not: id as string } }] },
      });
      if (!manager) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Manager not found in this organization" },
          { status: 400 }
        );
      }
    }

    if (data.userId) {
      const user = await tenantPrisma.raw.user.findUnique({
        where: { id: data.userId },
      });
      if (!user) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "User not found" },
          { status: 400 }
        );
      }
    }

    // Prepare update data
    const updateData: any = { ...data };

    if (data.hireDate) {
      updateData.hireDate = new Date(data.hireDate);
    }
    if (data.terminationDate) {
      updateData.terminationDate = new Date(data.terminationDate);
    }
    if (data.dateOfBirth) {
      updateData.dateOfBirth = new Date(data.dateOfBirth);
    }

    // Convert address JSON
    if (data.address) {
      updateData.address = data.address;
    }

    // Convert certifications and education JSON
    if (data.certifications) {
      updateData.certifications = data.certifications;
    }
    if (data.education) {
      updateData.education = data.education;
    }

    // Remove undefined fields
    Object.keys(updateData).forEach(key => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });

    const employee = await tenantPrisma.raw.employee.update({
      where: { id },
      data: updateData,
      include: {
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        manager: { select: { id: true, firstName: true, lastName: true } },
        user: { select: { id: true, email: true, name: true } },
      },
    });

    return NextResponse.json({ employee });
  } catch (error: any) {
    console.error("Update employee error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PATCH /api/hcm/employees/[id]/status
 * Deactivate/reactivate employee
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    // Check HCM module entitlement
    const entitlement = await enforcePermission(tenantContext, "hcm:employees:update");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    const body = await req.json();
    const { isActive, employmentStatus, terminationDate, terminationReason } = body;

    // Check if employee exists and belongs to organization
    const existingEmployee = await tenantPrisma.raw.employee.findFirst({
      where: { id, organizationId: tenantContext.organizationId!, },
    });

    if (!existingEmployee) {
      throw new NotFoundError("Employee", id);
    }

    const updateData: any = {};

    if (typeof isActive === "boolean") {
      updateData.isActive = isActive;
    }
    if (employmentStatus) {
      updateData.employmentStatus = employmentStatus;
    }
    if (terminationDate) {
      updateData.terminationDate = new Date(terminationDate);
    }
    if (terminationReason) {
      updateData.terminationReason = terminationReason;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "No valid fields to update" },
        { status: 400 }
      );
    }

    const employee = await tenantPrisma.raw.employee.update({
      where: { id },
      data: updateData,
      include: {
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        manager: { select: { id: true, firstName: true, lastName: true } },
        user: { select: { id: true, email: true, name: true } },
      },
    });

    return NextResponse.json({ employee });
  } catch (error: any) {
    console.error("Update employee status error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/hcm/employees/[id]
 * Delete employee (soft delete by setting isActive=false)
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    // Check HCM module entitlement
    const entitlement = await enforcePermission(tenantContext, "hcm:employees:delete");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    // Check if employee exists and belongs to organization
    const existingEmployee = await tenantPrisma.raw.employee.findFirst({
      where: { id, organizationId: tenantContext.organizationId!, },
    });

    if (!existingEmployee) {
      throw new NotFoundError("Employee", id);
    }

    // Soft delete - set isActive to false and employmentStatus to terminated
    await tenantPrisma.raw.employee.update({
      where: { id },
      data: {
        isActive: false,
        employmentStatus: "terminated",
        terminationDate: new Date(),
      },
    });

    return NextResponse.json({ message: "Employee deactivated successfully" });
  } catch (error: any) {
    console.error("Delete employee error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}