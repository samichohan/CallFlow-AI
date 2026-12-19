// app/api/finance/reports/trial-balance/route.ts
// Trial Balance Report API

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
    const asOfDate = searchParams.get("asOfDate");

    if (!asOfDate) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "asOfDate is required" },
        { status: 400 }
      );
    }

    const asOf = new Date(asOfDate);

    // Get all accounts with their opening balances
    const accounts = await tenantPrisma.raw.chartOfAccount.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        isActive: true,
      },
      orderBy: { accountCode: "asc" },
      select: { id: true, name: true, accountCode: true, type: true, openingBalanceCents: true },
    });

    // Calculate trial balance - simplified using opening balances
    // In production, this would sum all journal entries up to asOfDate
    let totalDebits = 0;
    let totalCredits = 0;

    const trialBalance = accounts.map((acc) => {
      // Asset and expense accounts normally have debit balances
      // Liability, equity, and revenue accounts normally have credit balances
      const isDebitBalance = acc.type === "asset" || acc.type === "expense";
      const amount = acc.openingBalanceCents || 0;

      if (isDebitBalance) {
        totalDebits += amount;
      } else {
        totalCredits += amount;
      }

      return {
        accountId: acc.id,
        accountName: acc.name,
        accountCode: acc.accountCode,
        accountType: acc.type,
        debitAmount: isDebitBalance ? amount : 0,
        creditAmount: isDebitBalance ? 0 : amount,
      };
    });

    const report = {
      reportType: "trial_balance",
      reportName: "Trial Balance",
      asOfDate,
      totalDebits,
      totalCredits,
      isBalanced: totalDebits === totalCredits,
      currency: "USD",
      accounts: trialBalance,
      generatedAt: new Date(),
    };

    return NextResponse.json({ report });
  } catch (error: any) {
    console.error("Get trial balance error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}