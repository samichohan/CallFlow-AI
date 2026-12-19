// app/api/finance/chart-of-accounts/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { updateChartOfAccountSchema, validateBody } from "@/lib/validation";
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
 * GET /api/finance/chart-of-accounts/[id]
 * Get chart of account details
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:chart_of_accounts:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const account = await tenantPrisma.raw.chartOfAccount.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
      include: {
        parent: { select: { id: true, name: true, accountCode: true } },
        children: { select: { id: true, name: true, accountCode: true } },
        _count: {
          select: {
            journalLines: true,
            arInvoiceLines: true,
            apBillLines: true,
            expenses: true,
          },
        },
      },
    });

    if (!account) {
      throw new NotFoundError("Account", id);
    }

    return NextResponse.json({ account });
  } catch (error: any) {
    console.error("Get chart of account error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/finance/chart-of-accounts/[id]
 * Update chart of account
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:chart_of_accounts:update");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.chartOfAccount.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
    });

    if (!existing) {
      throw new NotFoundError("Account", id);
    }

    const body = await req.json();
    const validation = validateBody(updateChartOfAccountSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    // Check if accountCode is unique within organization (if being changed)
    if (data.accountCode && data.accountCode !== existing.accountCode) {
      const existingCode = await tenantPrisma.raw.chartOfAccount.findFirst({
        where: { organizationId: tenantContext.organizationId!, accountCode: data.accountCode, id: { not: id } },
      });
      if (existingCode) {
        return NextResponse.json(
          { error: "DUPLICATE_RECORD", message: `Account code "${data.accountCode}" already exists` },
          { status: 409 }
        );
      }
    }

    // Check if name is unique within organization (if being changed)
    if (data.name && data.name !== existing.name) {
      const existingName = await tenantPrisma.raw.chartOfAccount.findFirst({
        where: { organizationId: tenantContext.organizationId!, name: data.name, id: { not: id } },
      });
      if (existingName) {
        return NextResponse.json(
          { error: "DUPLICATE_RECORD", message: `Account name "${data.name}" already exists` },
          { status: 409 }
        );
      }
    }

    // Validate parent belongs to same organization and is not self
    if (data.parentId) {
      if (data.parentId === id) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Account cannot be its own parent" },
          { status: 400 }
        );
      }
      const parent = await tenantPrisma.raw.chartOfAccount.findFirst({
        where: { id: data.parentId, organizationId: tenantContext.organizationId! },
      });
      if (!parent) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Parent account not found in this organization" },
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

    const account = await tenantPrisma.raw.chartOfAccount.update({
      where: { id },
      data: updateData,
      include: {
        parent: { select: { id: true, name: true, accountCode: true } },
        children: { select: { id: true, name: true, accountCode: true } },
      },
    });

    return NextResponse.json({ account });
  } catch (error: any) {
    console.error("Update chart of account error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/finance/chart-of-accounts/[id]
 * Deactivate account (soft delete by setting isActive=false)
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:chart_of_accounts:delete");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.chartOfAccount.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
    });

    if (!existing) {
      throw new NotFoundError("Account", id);
    }

    // Check if account has journal lines
    const lineCount = await tenantPrisma.raw.journalEntryLine.count({
      where: { accountId: id },
    });

    if (lineCount > 0) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: `Cannot deactivate account with ${lineCount} journal entries.` },
        { status: 400 }
      );
    }

    // Check if account has children
    const childCount = await tenantPrisma.raw.chartOfAccount.count({
      where: { parentId: id, organizationId: tenantContext.organizationId! },
    });

    if (childCount > 0) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: `Cannot deactivate account with ${childCount} sub-accounts.` },
        { status: 400 }
      );
    }

    // Soft delete - set isActive to false
    await tenantPrisma.raw.chartOfAccount.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json({ message: "Account deactivated successfully" });
  } catch (error: any) {
    console.error("Delete chart of account error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}