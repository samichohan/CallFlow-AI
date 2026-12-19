// app/api/finance/reports/route.ts
import { NextRequest, NextResponse } from "next/server";
import { authorizeFinance } from "@/lib/finance-auth";
import { generateFinancialStatements } from "@/lib/finance";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const startParam = searchParams.get("startDate");
    const endParam = searchParams.get("endDate");
    const startDate = startParam ? new Date(startParam) : undefined;
    const endDate = endParam ? new Date(endParam) : undefined;

    const statements = await generateFinancialStatements(auth.organizationId, startDate, endDate);
    return NextResponse.json(statements);
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to generate reports" }, { status: 500 });
  }
}
