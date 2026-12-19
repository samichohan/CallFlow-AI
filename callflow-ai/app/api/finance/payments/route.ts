// app/api/finance/payments/route.ts
// Payment CRUD API

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import {
  createFinancePaymentSchema,
  updateFinancePaymentSchema,
  financePaymentSearchSchema,
  validateBody,
  validateQuery,
} from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/finance/payments
 * List payments with pagination, search and filters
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

    const entitlement = await enforcePermission(
      await resolveTenantContext(admin.id),
      "finance:payments:read"
    );
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const tenantContext = await resolveTenantContext(admin.id);
    const tenantPrisma = createTenantPrisma(tenantContext);

    const { searchParams } = new URL(req.url);
    const queryValidation = validateQuery(financePaymentSearchSchema, Object.fromEntries(searchParams));

    if (!queryValidation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Invalid query parameters", issues: queryValidation.error?.issues },
        { status: 400 }
      );
    }

    const { page = 1, pageSize = 20, q, paymentType, paymentMethod, status, startDate, endDate } = queryValidation.data!;

    const where: any = {
      organizationId: tenantContext.organizationId!,
    };

    if (q) {
      where.OR = [
        { paymentNumber: { contains: q, mode: "insensitive" } },
        { reference: { contains: q, mode: "insensitive" } },
        { notes: { contains: q, mode: "insensitive" } },
      ];
    }

    if (paymentType) where.paymentType = paymentType;
    if (paymentMethod) where.paymentMethod = paymentMethod;
    if (status) where.status = status;
    if (startDate) where.paymentDate = { gte: new Date(startDate) };
    if (endDate) {
      where.paymentDate = { ...(where.paymentDate as object), lte: new Date(endDate) };
    }

    const [payments, total] = await Promise.all([
      tenantPrisma.raw.financePayment.findMany({
        where,
        orderBy: { paymentDate: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          arInvoice: { select: { id: true, invoiceNumber: true } },
          apBill: { select: { id: true, billNumber: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      tenantPrisma.raw.financePayment.count({ where }),
    ]);

    return NextResponse.json({
      payments,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error: any) {
    console.error("Get payments error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/finance/payments
 * Create a new payment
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

    const entitlement = await enforcePermission(
      await resolveTenantContext(admin.id),
      "finance:payments:create"
    );
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const tenantContext = await resolveTenantContext(admin.id);
    const tenantPrisma = createTenantPrisma(tenantContext);

    const body = await req.body ? await req.json() : {};
    const validation = validateBody(createFinancePaymentSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    // Verify invoice belongs to organization if specified
    if (data.arInvoiceId) {
      const invoice = await tenantPrisma.raw.arInvoice.findFirst({
        where: { id: data.arInvoiceId, organizationId: tenantContext.organizationId! },
      });
      if (!invoice) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Invoice not found in this organization" },
          { status: 400 }
        );
      }
    }

    // Verify bill belongs to organization if specified
    if (data.apBillId) {
      const bill = await tenantPrisma.raw.apBill.findFirst({
        where: { id: data.apBillId, organizationId: tenantContext.organizationId! },
      });
      if (!bill) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Bill not found in this organization" },
          { status: 400 }
        );
      }
    }

    // Generate payment number
    const count = await tenantPrisma.raw.financePayment.count({
      where: { organizationId: tenantContext.organizationId! },
    });
    const paymentNumber = `PAY-${String(count + 1).padStart(4, "0")}`;

    const payment = await tenantPrisma.raw.financePayment.create({
      data: {
        ...data,
        organizationId: tenantContext.organizationId!,
        createdById: admin.id,
        paymentNumber,
        paymentDate: new Date(data.paymentDate),
      },
      include: {
        arInvoice: { select: { id: true, invoiceNumber: true } },
        apBill: { select: { id: true, billNumber: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return NextResponse.json({ payment }, { status: 201 });
  } catch (error: any) {
    console.error("Create payment error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}