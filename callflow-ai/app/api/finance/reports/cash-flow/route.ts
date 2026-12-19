// app/api/finance/reports/cash-flow/route.ts
// Cash Flow Report API

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";

export const dynamic = "force-dynamic";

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
      "finance:reports:read"
    );
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const tenantContext = await resolveTenantContext(admin.id);
    const tenantPrisma = createTenantPrisma(tenantContext);

    const { searchParams } = new URL(req.url);
    const periodStart = searchParams.get("startDate");
    const periodEnd = searchParams.get("endDate");

    if (!periodStart || !periodEnd) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "startDate and endDate are required" },
        { status: 400 }
      );
    }

    const startDate = new Date(periodStart);
    const endDate = new Date(periodEnd);

    // Cash inflows from paid invoices
    const paidInvoices = await tenantPrisma.raw.arInvoice.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        status: { in: ["paid", "partially_paid"] },
        issueDate: { gte: startDate, lte: endDate },
      },
      select: { amountPaidCents: true },
    });

    // Cash outflows from paid bills
    const paidBills = await tenantPrisma.raw.apBill.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        status: { in: ["paid", "partially_paid"] },
        issueDate: { gte: startDate, lte: endDate },
      },
      select: { amountPaidCents: true },
    });

    // Cash outflows from paid expenses
    const paidExpenses = await tenantPrisma.raw.expenseRecord.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        status: "paid",
        expenseDate: { gte: startDate, lte: endDate },
      },
      select: { amountCents: true },
    });

    const cashInflow = paidInvoices.reduce((sum, inv) => sum + inv.amountPaidCents, 0);
    const cashOutflow =
      paidBills.reduce((sum, bill) => sum + bill.amountPaidCents, 0) +
      paidExpenses.reduce((sum, exp) => sum + exp.amountCents, 0);

    const netCashFlow = cashInflow - cashOutflow;

    const report = {
      reportType: "cash_flow",
      reportName: "Cash Flow Statement",
      periodStart,
      periodEnd,
      cashInflow,
      cashOutflow,
      netCashFlow,
      currency: "USD",
      generatedAt: new Date(),
    };

    return NextResponse.json({ report });
  } catch (error: any) {
    console.error("Get cash flow error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}