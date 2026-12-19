// app/api/finance/tax-currency/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeFinance } from "@/lib/finance-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  const [taxRates, currencyRates] = await Promise.all([
    prisma.taxRate.findMany({ where: { organizationId: auth.organizationId, isActive: true }, orderBy: { code: "asc" } }),
    prisma.currencyRate.findMany({ where: { organizationId: auth.organizationId }, orderBy: { effectiveDate: "desc" } }),
  ]);

  return NextResponse.json({ taxRates, currencyRates });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (body.kind === "currency") {
      const { baseCurrency = "USD", targetCurrency, rate } = body;
      if (!targetCurrency || !rate || Number(rate) <= 0) {
        return NextResponse.json({ error: "VALIDATION_ERROR", message: "Valid targetCurrency and positive rate required" }, { status: 400 });
      }
      const currencyRate = await prisma.currencyRate.create({
        data: {
          organizationId: auth.organizationId,
          baseCurrency: String(baseCurrency).toUpperCase(),
          targetCurrency: String(targetCurrency).toUpperCase(),
          rate: Number(rate),
        },
      });
      return NextResponse.json({ currencyRate }, { status: 201 });
    }

    const { name, code, ratePercent, country, category = "sales", isDefault = false } = body;
    if (!name?.trim() || !code?.trim() || ratePercent === undefined) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "name, code, and ratePercent required" }, { status: 400 });
    }
    const taxRate = await prisma.taxRate.create({
      data: {
        organizationId: auth.organizationId,
        name: name.trim(),
        code: code.trim().toUpperCase(),
        ratePercent: Number(ratePercent),
        country: country || null,
        category,
        isDefault: Boolean(isDefault),
      },
    });
    return NextResponse.json({ taxRate }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to save tax/currency config" }, { status: 500 });
  }
}
