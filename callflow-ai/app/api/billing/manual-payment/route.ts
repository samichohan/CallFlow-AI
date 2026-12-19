// app/api/billing/manual-payment/route.ts
// Company-facing endpoint to view Platform receiving accounts (JazzCash, Easypaisa, Bank) & submit payment proof

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const [payoutAccounts, requests] = await Promise.all([
    prisma.platformPayoutAccount.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.subscriptionPaymentRequest.findMany({
      where: { organizationId: tenant.organizationId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return NextResponse.json({ payoutAccounts, requests });
}

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  try {
    const body = await req.json();
    const { planId, paymentMethod, transactionRef, senderPhone, notes } = body;
    if (!planId || !paymentMethod || !transactionRef?.trim()) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "planId, paymentMethod, and transactionRef (TID) are required" },
        { status: 400 }
      );
    }

    const plan = await prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Selected plan not found" }, { status: 404 });
    }

    const request = await prisma.subscriptionPaymentRequest.create({
      data: {
        organizationId: tenant.organizationId,
        planId: plan.id,
        paymentMethod,
        amountCents: plan.monthlyPriceCents,
        currency: "USD",
        transactionRef: transactionRef.trim(),
        senderPhone: senderPhone?.trim() || null,
        notes: notes?.trim() || null,
        status: "pending",
      },
    });

    return NextResponse.json({ request }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to submit payment" }, { status: 500 });
  }
}
