// app/api/finance/reports/profit-loss/route.ts
// Profit & Loss Report API

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/finance/reports/profit-loss
 * Generate Profit & Loss report for a period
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

    // Get all revenue accounts
    const revenueAccounts = await tenantPrisma.raw.chartOfAccount.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        type: "revenue",
        isActive: true,
      },
      select: { id: true, name: true, accountCode: true },
    });

    // Get all expense accounts
    const expenseAccounts = await tenantPrisma.raw.chartOfAccount.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        type: "expense",
        isActive: true,
      },
      select: { id: true, name: true, accountCode: true },
    });

    // Get revenue from invoices in period
    const revenueInvoices = await tenantPrisma.raw.arInvoice.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        status: { in: ["paid", "partially_paid"] },
        issueDate: { gte: startDate, lte: endDate },
      },
      select: { totalCents: true },
    });

    // Get expenses from expense records in period
    const expenseRecords = await tenantPrisma.raw.expenseRecord.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        status: "paid",
        expenseDate: { gte: startDate, lte: endDate },
      },
      select: { amountCents: true },
    });

    // Get expenses from bills in period
    const expenseBills = await tenantPrisma.raw.apBill.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        status: { in: ["paid", "partially_paid"] },
        issueDate: { gte: startDate, lte: endDate },
      },
      select: { totalCents: true },
    });

    const totalRevenue = revenueInvoices.reduce((sum, inv) => sum + inv.totalCents, 0);
    const totalExpenses =
      expenseRecords.reduce((sum, exp) => sum + exp.amountCents, 0) +
      expenseBills.reduce((sum, bill) => sum + bill.totalCents, 0);

    const netProfit = totalRevenue - totalExpenses;

    const report = {
      reportType: "profit_loss",
      reportName: "Profit & Loss Statement",
      periodStart,
      periodEnd,
      totalRevenue,
      totalExpenses,
      netProfit,
      currency: "USD",
      revenueByAccount: revenueAccounts.map((acc) => ({
        accountId: acc.id,
        accountName: acc.name,
        accountCode: acc.accountCode,
        amount: 0, // Simplified - would need to allocate invoice lines to accounts
      })),
      expensesByAccount: expenseAccounts.map((acc) => ({
        accountId: acc.id,
        accountName: acc.name,
        accountCode: acc.accountCode,
        amount: 0, // Simplified
      })),
      generatedAt: new Date(),
    };

    return NextResponse.json({ report });
  } catch (error: any) {
    console.error("Get P&L report error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}