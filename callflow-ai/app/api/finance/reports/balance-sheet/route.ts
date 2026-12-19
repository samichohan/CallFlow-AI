// app/api/finance/reports/balance-sheet/route.ts
// Balance Sheet Report API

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

    // Get all asset accounts
    const assetAccounts = await tenantPrisma.raw.chartOfAccount.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        type: "asset",
        isActive: true,
      },
      select: { id: true, name: true, accountCode: true, openingBalanceCents: true },
    });

    // Get all liability accounts
    const liabilityAccounts = await tenantPrisma.raw.chartOfAccount.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        type: "liability",
        isActive: true,
      },
      select: { id: true, name: true, accountCode: true, openingBalanceCents: true },
    });

    // Get all equity accounts
    const equityAccounts = await tenantPrisma.raw.chartOfAccount.findMany({
      where: {
        organizationId: tenantContext.organizationId!,
        type: "equity",
        isActive: true,
      },
      select: { id: true, name: true, accountCode: true, openingBalanceCents: true },
    });

    // Simplified balance sheet - uses opening balances as base
    // In a full implementation, this would calculate from journal entries
    const totalAssets = assetAccounts.reduce((sum, acc) => sum + (acc.openingBalanceCents || 0), 0);
    const totalLiabilities = liabilityAccounts.reduce((sum, acc) => sum + (acc.openingBalanceCents || 0), 0);
    const totalEquity = equityAccounts.reduce((sum, acc) => sum + (acc.openingBalanceCents || 0), 0);

    const report = {
      reportType: "balance_sheet",
      reportName: "Balance Sheet",
      asOfDate,
      totalAssets,
      totalLiabilities,
      totalEquity,
      currency: "USD",
      assets: assetAccounts.map((acc) => ({
        accountId: acc.id,
        accountName: acc.name,
        accountCode: acc.accountCode,
        amount: acc.openingBalanceCents || 0,
      })),
      liabilities: liabilityAccounts.map((acc) => ({
        accountId: acc.id,
        accountName: acc.name,
        accountCode: acc.accountCode,
        amount: acc.openingBalanceCents || 0,
      })),
      equity: equityAccounts.map((acc) => ({
        accountId: acc.id,
        accountName: acc.name,
        accountCode: acc.accountCode,
        amount: acc.openingBalanceCents || 0,
      })),
      generatedAt: new Date(),
    };

    return NextResponse.json({ report });
  } catch (error: any) {
    console.error("Get balance sheet error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}