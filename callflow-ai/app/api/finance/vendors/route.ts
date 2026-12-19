// app/api/finance/vendors/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeFinance } from "@/lib/finance-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  const vendors = await prisma.vendor.findMany({
    where: { organizationId: auth.organizationId, isActive: true },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ vendors });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (!body?.name?.trim()) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "Vendor name is required" }, { status: 400 });
    }
    const vendor = await prisma.vendor.create({
      data: {
        organizationId: auth.organizationId,
        name: body.name.trim(),
        email: body.email?.trim() || null,
        phone: body.phone?.trim() || null,
        address: body.address?.trim() || null,
        taxId: body.taxId?.trim() || null,
        paymentTerms: body.paymentTerms || "Net 30",
      },
    });
    return NextResponse.json({ vendor }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to create vendor" }, { status: 500 });
  }
}
