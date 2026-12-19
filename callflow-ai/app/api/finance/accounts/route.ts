// app/api/finance/accounts/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeFinance } from "@/lib/finance-auth";
import { ensureDefaultChartOfAccounts, generateFinancialStatements } from "@/lib/finance";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createAccountSchema = z.object({
  accountCode: z.string().min(1).max(20).optional(),
  code: z.string().min(1).max(20).optional(),
  name: z.string().min(1).max(120),
  type: z.enum(["asset", "liability", "equity", "revenue", "expense"]),
  category: z.string().optional(),
  description: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  await ensureDefaultChartOfAccounts(auth.organizationId);
  const statements = await generateFinancialStatements(auth.organizationId);
  const accounts = statements.trialBalance.rows.map((r) => ({
    id: r.accountId,
    accountCode: r.accountCode,
    code: r.accountCode,
    name: r.name,
    type: r.type,
    category: r.category,
    balanceCents: r.netBalanceCents,
  }));
  return NextResponse.json({ accounts });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "VALIDATION_ERROR", issues: parsed.error.issues }, { status: 400 });
    }

    const accountCode = (parsed.data.accountCode || parsed.data.code || "").trim();
    if (!accountCode) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "Account code is required" }, { status: 400 });
    }

    const { name, type, category, description } = parsed.data;
    const defaultCategory =
      type === "asset" ? "current_asset" :
      type === "liability" ? "current_liability" :
      type === "equity" ? "equity" :
      type === "revenue" ? "operating_revenue" : "operating_expense";

    const account = await prisma.chartOfAccount.create({
      data: {
        organizationId: auth.organizationId,
        accountCode,
        name: name.trim(),
        type,
        category: category || defaultCategory,
        description: description || null,
      },
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return NextResponse.json({ error: "DUPLICATE_CODE", message: "Account code or name already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to create account" }, { status: 500 });
  }
}
