// app/api/finance/invoices/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { updateInvoiceSchema, validateBody } from "@/lib/validation";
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
 * GET /api/finance/invoices/[id]
 * Get invoice details
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:invoices:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const invoice = await tenantPrisma.raw.arInvoice.findFirst({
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

    if (!invoice) {
      throw new NotFoundError("Invoice", id);
    }

    return NextResponse.json({ invoice });
  } catch (error: any) {
    console.error("Get invoice error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/finance/invoices/[id]
 * Update invoice
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:invoices:update");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.arInvoice.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
    });

    if (!existing) {
      throw new NotFoundError("Invoice", id);
    }

    const body = await req.json();
    const validation = validateBody(updateInvoiceSchema, body);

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

    const invoice = await tenantPrisma.raw.arInvoice.update({
      where: { id },
      data: updateData,
      include: {
        lines: {
          include: { account: { select: { id: true, name: true } } },
        },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return NextResponse.json({ invoice });
  } catch (error: any) {
    console.error("Update invoice error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/finance/invoices/[id]
 * Delete invoice (only draft invoices can be deleted)
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:invoices:delete");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.arInvoice.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
    });

    if (!existing) {
      throw new NotFoundError("Invoice", id);
    }

    if (existing.status !== "draft") {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: `Cannot delete ${existing.status} invoice` },
        { status: 400 }
      );
    }

    await tenantPrisma.raw.arInvoice.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Invoice deleted successfully" });
  } catch (error: any) {
    console.error("Delete invoice error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}