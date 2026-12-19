// app/api/finance/journal-entries/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { updateJournalEntrySchema, validateBody } from "@/lib/validation";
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
 * GET /api/finance/journal-entries/[id]
 * Get journal entry details
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:journal_entries:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const entry = await tenantPrisma.raw.journalEntry.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
      include: {
        lines: {
          include: { account: { select: { id: true, name: true, accountCode: true } } },
          orderBy: { createdAt: "asc" },
        },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        approvedBy: { select: { id: true, firstName: true, lastName: true } },
        postedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!entry) {
      throw new NotFoundError("Journal Entry", id);
    }

    return NextResponse.json({ entry });
  } catch (error: any) {
    console.error("Get journal entry error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/finance/journal-entries/[id]
 * Update journal entry (only draft entries can be updated)
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:journal_entries:update");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.journalEntry.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
      include: { lines: true },
    });

    if (!existing) {
      throw new NotFoundError("Journal Entry", id);
    }

    if (existing.status !== "draft") {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: `Cannot update ${existing.status} journal entry` },
        { status: 400 }
      );
    }

    const body = await req.json();
    const validation = validateBody(updateJournalEntrySchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    const updateData: any = { ...data };
    if (data.entryDate) {
      updateData.entryDate = new Date(data.entryDate);
    }
    Object.keys(updateData).forEach((key) => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });

    const entry = await tenantPrisma.raw.journalEntry.update({
      where: { id },
      data: updateData,
      include: {
        lines: {
          include: { account: { select: { id: true, name: true, accountCode: true } } },
          orderBy: { createdAt: "asc" },
        },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return NextResponse.json({ entry });
  } catch (error: any) {
    console.error("Update journal entry error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/finance/journal-entries/[id]
 * Delete journal entry (only draft entries can be deleted)
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;

    const entitlement = await enforcePermission(tenantContext, "finance:journal_entries:delete");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const existing = await tenantPrisma.raw.journalEntry.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
    });

    if (!existing) {
      throw new NotFoundError("Journal Entry", id);
    }

    if (existing.status !== "draft") {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: `Cannot delete ${existing.status} journal entry` },
        { status: 400 }
      );
    }

    await tenantPrisma.raw.journalEntry.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Journal entry deleted successfully" });
  } catch (error: any) {
    console.error("Delete journal entry error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}