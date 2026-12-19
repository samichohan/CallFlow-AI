// app/api/finance/bills/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { updateBillSchema, validateBody } from "@/lib/validation";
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
 * GET /api/finance/bills/[id]
 * Get bill details
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:bills:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const bill = await tenantPrisma.raw.apBill.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
      include: {
        lines: {
          include: { account: { select: { id: true, name: true, accountCode: true } } },
          orderBy: { createdAt: "asc" },
        },
        payments: {
          select: { id: true, paymentNumber: true, amountCents: true, paymentDate: true, paymentMethod: true },
          orderBy: { paymentDate: "desc" },
        },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!bill) {
      throw new NotFoundError("Bill", id);
    }

    return NextResponse.json({ bill });
  } catch (error: any) {
    console.error("Get bill error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/finance/bills/[id]
 * Update bill
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:bills:update");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.apBill.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
    });

    if (!existing) {
      throw new NotFoundError("Bill", id);
    }

    const body = await req.body ? await req.json() : {};
    const validation = validateBody(updateBillSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    const updateData: any = { ...data };
    if (data.issueDate) {
      updateData.issueDate = new Date(data.issueDate);
    }
    if (data.dueDate) {
      updateData.dueDate = new Date(data.dueDate);
    }
    Object.keys(updateData).forEach((key) => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });

    const bill = await tenantPrisma.raw.apBill.update({
      where: { id },
      data: updateData,
      include: {
        lines: {
          include: { account: { select: { id: true, name: true } } },
        },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return NextResponse.json({ bill });
  } catch (error: any) {
    console.error("Update bill error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/finance/bills/[id]
 * Delete bill (only draft bills can be deleted)
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:bills:delete");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.apBill.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
    });

    if (!existing) {
      throw new NotFoundError("Bill", id);
    }

    if (existing.status !== "draft") {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: `Cannot delete ${existing.status} bill` },
        { status: 400 }
      );
    }

    await tenantPrisma.raw.apBill.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Bill deleted successfully" });
  } catch (error: any) {
    console.error("Delete bill error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}