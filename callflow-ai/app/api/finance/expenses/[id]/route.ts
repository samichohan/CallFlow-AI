// app/api/finance/expenses/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { updateExpenseRecordSchema, validateBody } from "@/lib/validation";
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
 * GET /api/finance/expenses/[id]
 * Get expense record details
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:expenses:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const expense = await tenantPrisma.raw.expenseRecord.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
      include: {
        category: { select: { id: true, name: true } },
        account: { select: { id: true, name: true, accountCode: true } },
        employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        approvedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!expense) {
      throw new NotFoundError("Expense", id);
    }

    return NextResponse.json({ expense });
  } catch (error: any) {
    console.error("Get expense error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/finance/expenses/[id]
 * Update expense record
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:expenses:update");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.expenseRecord.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
    });

    if (!existing) {
      throw new NotFoundError("Expense", id);
    }

    const body = await req.body ? await req.json() : {};
    const validation = validateBody(updateExpenseRecordSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    // Verify category belongs to same organization
    if (data.categoryId) {
      const category = await tenantPrisma.raw.expenseCategory.findFirst({
        where: { id: data.categoryId, organizationId: tenantContext.organizationId! },
      });
      if (!category) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Expense category not found in this organization" },
          { status: 400 }
        );
      }
    }

    // Validate account belongs to same organization
    if (data.accountId) {
      const account = await tenantPrisma.raw.chartOfAccount.findFirst({
        where: { id: data.accountId, organizationId: tenantContext.organizationId! },
      });
      if (!account) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Account not found in this organization" },
          { status: 400 }
        );
      }
    }

    const updateData: any = { ...data };
    if (data.expenseDate) {
      updateData.expenseDate = new Date(data.expenseDate);
    }
    Object.keys(updateData).forEach((key) => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });

    const expense = await tenantPrisma.raw.expenseRecord.update({
      where: { id },
      data: updateData,
      include: {
        category: { select: { id: true, name: true } },
        account: { select: { id: true, name: true, accountCode: true } },
        employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        approvedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return NextResponse.json({ expense });
  } catch (error: any) {
    console.error("Update expense error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/finance/expenses/[id]
 * Delete expense record
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:expenses:delete");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.expenseRecord.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
    });

    if (!existing) {
      throw new NotFoundError("Expense", id);
    }

    await tenantPrisma.raw.expenseRecord.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Expense deleted successfully" });
  } catch (error: any) {
    console.error("Delete expense error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}