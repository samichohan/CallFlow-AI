// app/api/finance/stats/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeFinance } from "@/lib/finance-auth";
import { ensureDefaultChartOfAccounts, generateFinancialStatements } from "@/lib/finance";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;
  const { organizationId } = auth;

  try {
    await ensureDefaultChartOfAccounts(organizationId);
    const statements = await generateFinancialStatements(organizationId);

    const [
      totalAccounts,
      totalJournalEntries,
      totalInvoices,
      arDueAgg,
      totalBills,
      apDueAgg,
      bankAgg,
      pendingExpenses,
    ] = await Promise.all([
      prisma.chartOfAccount.count({ where: { organizationId, isActive: true } }),
      prisma.journalEntry.count({ where: { organizationId, status: "posted" } }),
      prisma.arInvoice.count({ where: { organizationId } }),
      prisma.arInvoice.aggregate({
        where: { organizationId, status: { in: ["sent", "partially_paid", "overdue"] } },
        _sum: { amountDueCents: true },
      }),
      prisma.apBill.count({ where: { organizationId } }),
      prisma.apBill.aggregate({
        where: { organizationId, status: { in: ["sent", "partially_paid", "overdue"] } },
        _sum: { amountDueCents: true },
      }),
      prisma.bankAccount.aggregate({
        where: { organizationId, isActive: true },
        _sum: { currentBalanceCents: true },
      }),
      prisma.expenseRecord.count({ where: { organizationId, status: "submitted" } }),
    ]);

    return NextResponse.json({
      totalAccounts,
      totalJournalEntries,
      totalInvoices,
      arOutstandingCents: arDueAgg._sum.amountDueCents || 0,
      totalBills,
      apOutstandingCents: apDueAgg._sum.amountDueCents || 0,
      bankBalanceCents: bankAgg._sum.currentBalanceCents || 0,
      pendingExpenses,
      totalRevenueCents: statements.profitAndLoss.totalRevenueCents,
      totalExpenseCents: statements.profitAndLoss.totalExpenseCents,
      netIncomeCents: statements.profitAndLoss.netIncomeCents,
      totalAssetsCents: statements.balanceSheet.totalAssetsCents,
      totalLiabilitiesCents: statements.balanceSheet.totalLiabilitiesCents,
      isTrialBalanced: statements.trialBalance.isBalanced,
    });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to load finance stats" }, { status: 500 });
  }
}
