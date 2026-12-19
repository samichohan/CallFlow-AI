// app/api/finance/expense-categories/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { updateExpenseCategorySchema, validateBody } from "@/lib/validation";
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
 * GET /api/finance/expense-categories/[id]
 * Get expense category details
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:expense_categories:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const category = await tenantPrisma.raw.expenseCategory.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
      include: { account: { select: { id: true, name: true, accountCode: true } } },
    });

    if (!category) {
      throw new NotFoundError("Expense Category", id);
    }

    return NextResponse.json({ category });
  } catch (error: any) {
    console.error("Get expense category error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/finance/expense-categories/[id]
 * Update expense category
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:expense_categories:update");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.expenseCategory.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
    });

    if (!existing) {
      throw new NotFoundError("Expense Category", id);
    }

    const body = await req.body ? await req.json() : {};
    const validation = validateBody(updateExpenseCategorySchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    // Check if name is unique within organization (if being changed)
    if (data.name && data.name !== existing.name) {
      const existingName = await tenantPrisma.raw.expenseCategory.findFirst({
        where: { organizationId: tenantContext.organizationId!, name: data.name, id: { not: id } },
      });
      if (existingName) {
        return NextResponse.json(
          { error: "DUPLICATE_RECORD", message: `Expense category "${data.name}" already exists` },
          { status: 409 }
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
    Object.keys(updateData).forEach((key) => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });

    const category = await tenantPrisma.raw.expenseCategory.update({
      where: { id },
      data: updateData,
      include: { account: { select: { id: true, name: true, accountCode: true } } },
    });

    return NextResponse.json({ category });
  } catch (error: any) {
    console.error("Update expense category error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/finance/expense-categories/[id]
 * Deactivate expense category
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:expense_categories:delete");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.expenseCategory.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
    });

    if (!existing) {
      throw new NotFoundError("Expense Category", id);
    }

    // Soft delete - set isActive to false
    await tenantPrisma.raw.expenseCategory.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json({ message: "Expense category deactivated successfully" });
  } catch (error: any) {
    console.error("Delete expense category error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}