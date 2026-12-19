// app/api/hcm/employees/route.ts
// HCM Employee CRUD API

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { createEmployeeSchema, updateEmployeeSchema, employeeSearchSchema, validateBody, validateQuery } from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/hcm/employees
 * List employees with pagination, search and filters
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
    const entitlement = await enforcePermission(await resolveTenantContext(admin.id), "hcm:employees:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    const tenantContext = await resolveTenantContext(admin.id);
    const tenantPrisma = createTenantPrisma(tenantContext);

    const { searchParams } = new URL(req.url);
    const queryValidation = validateQuery(employeeSearchSchema, Object.fromEntries(searchParams));

    if (!queryValidation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Invalid query parameters", issues: queryValidation.error?.issues },
        { status: 400 }
      );
    }

    const { page = 1, pageSize = 20, q, departmentId, designationId, branchId, employmentStatus, isActive } = queryValidation.data!;

    const where: any = {
      organizationId: tenantContext.organizationId!,
    };

    if (q) {
      where.OR = [
        { firstName: { contains: q, mode: "insensitive" } },
        { lastName: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { employeeId: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
      ];
    }

    if (departmentId) where.departmentId = departmentId;
    if (designationId) where.designationId = designationId;
    if (branchId) where.branchId = branchId;
    if (employmentStatus) where.employmentStatus = employmentStatus;
    if (isActive !== undefined) where.isActive = isActive;

    const [employees, total] = await Promise.all([
      tenantPrisma.raw.employee.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          department: { select: { id: true, name: true } },
          designation: { select: { id: true, name: true } },
          branch: { select: { id: true, name: true } },
          manager: { select: { id: true, firstName: true, lastName: true } },
          user: { select: { id: true, email: true, name: true } },
          _count: {
            select: {
              directReports: true,
              leaveRequests: true,
              attendances: true,
              documents: true,
            },
          },
        },
      }),
      tenantPrisma.raw.employee.count({ where }),
    ]);

    return NextResponse.json({
      employees,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error: any) {
    console.error("Get employees error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/hcm/employees
 * Create a new employee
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

    // Check HCM module entitlement
    const entitlement = await enforcePermission(await resolveTenantContext(admin.id), "hcm:employees:create");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }

    const tenantContext = await resolveTenantContext(admin.id);
    const tenantPrisma = createTenantPrisma(tenantContext);

    const body = await req.json();
    const validation = validateBody(createEmployeeSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    // Check if employeeId is unique within organization
    const existingEmployeeId = await tenantPrisma.raw.employee.findFirst({
      where: { organizationId: tenantContext.organizationId!, employeeId: data.employeeId },
    });
    if (existingEmployeeId) {
      return NextResponse.json(
        { error: "DUPLICATE_RECORD", message: `Employee with ID "${data.employeeId}" already exists` },
        { status: 409 }
      );
    }

    // Check if userId is unique within organization (if provided)
    if (data.userId) {
      const existingUser = await tenantPrisma.raw.employee.findFirst({
        where: { organizationId: tenantContext.organizationId!, userId: data.userId },
      });
      if (existingUser) {
        return NextResponse.json(
          { error: "DUPLICATE_RECORD", message: "Employee with this user already exists" },
          { status: 409 }
        );
      }
    }

    // Check if email is unique within organization (if provided)
    if (data.email) {
      const existingEmail = await tenantPrisma.raw.employee.findFirst({
        where: { organizationId: tenantContext.organizationId!, email: data.email },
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
        where: { id: data.departmentId, organizationId: tenantContext.organizationId! },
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
        where: { id: data.designationId, organizationId: tenantContext.organizationId! },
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
        where: { id: data.branchId, organizationId: tenantContext.organizationId! },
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
        where: { id: data.managerId, organizationId: tenantContext.organizationId! },
      });
      if (!manager) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Manager not found in this organization" },
          { status: 400 }
        );
      }
    }

    if (data.salaryStructureId) {
      const structure = await tenantPrisma.raw.salaryStructure.findFirst({
        where: { id: data.salaryStructureId, organizationId: tenantContext.organizationId! },
      });
      if (!structure) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Salary structure not found in this organization" },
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

    // Prepare create data
    const createData: any = {
      ...data,
      organizationId: tenantContext.organizationId!,
      hireDate: new Date(data.hireDate),
    };

    if (data.terminationDate) {
      createData.terminationDate = new Date(data.terminationDate);
    }

    if (data.dateOfBirth) {
      createData.dateOfBirth = new Date(data.dateOfBirth);
    }

    // Convert address JSON
    if (data.address) {
      createData.address = data.address;
    }

    // Convert certifications and education JSON
    if (data.certifications) {
      createData.certifications = data.certifications;
    }
    if (data.education) {
      createData.education = data.education;
    }

    const employee = await tenantPrisma.raw.employee.create({
      data: createData,
      include: {
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        manager: { select: { id: true, firstName: true, lastName: true } },
        user: { select: { id: true, email: true, name: true } },
      },
    });

    return NextResponse.json({ employee }, { status: 201 });
  } catch (error: any) {
    console.error("Create employee error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}