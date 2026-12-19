// app/api/admin/billing/route.ts
// Super Admin Platform Revenue, Payment Approvals (JazzCash/Easypaisa/Bank), Receiving Accounts & Payout Withdrawals

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function requireSuper(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return { ok: false as const, res: NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 }) };
  if (admin.role !== "super_admin") {
    return { ok: false as const, res: NextResponse.json({ error: "FORBIDDEN", message: "Super Admin only" }, { status: 403 }) };
  }
  return { ok: true as const, admin };
}

export async function GET(req: NextRequest) {
  const check = await requireSuper(req);
  if (!check.ok) return check.res;

  const [payoutAccounts, paymentRequests, payouts, stripePayments] = await Promise.all([
    prisma.platformPayoutAccount.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.subscriptionPaymentRequest.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.platformPayout.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.payment.aggregate({ where: { status: "succeeded" }, _sum: { amountCents: true } }),
  ]);

  const approvedManualCents = paymentRequests
    .filter((r) => r.status === "approved")
    .reduce((s, r) => s + r.amountCents, 0);
  const totalRevenueCents = (stripePayments._sum.amountCents || 0) + approvedManualCents;
  const totalWithdrawnCents = payouts
    .filter((p) => p.status === "completed")
    .reduce((s, p) => s + p.amountCents, 0);

  return NextResponse.json({
    summary: {
      totalRevenueCents,
      totalWithdrawnCents,
      availableBalanceCents: Math.max(0, totalRevenueCents - totalWithdrawnCents),
      pendingCount: paymentRequests.filter((r) => r.status === "pending").length,
    },
    payoutAccounts,
    paymentRequests,
    payouts,
  });
}

export async function POST(req: NextRequest) {
  const check = await requireSuper(req);
  if (!check.ok) return check.res;

  const body = await req.json();
  if (body.kind === "payout_account") {
    const { provider, accountTitle, accountNumber, bankName, iban, instructions } = body;
    if (!provider || !accountTitle || !accountNumber) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "provider, accountTitle, accountNumber required" }, { status: 400 });
    }
    const account = await prisma.platformPayoutAccount.create({
      data: {
        provider,
        accountTitle: accountTitle.trim(),
        accountNumber: accountNumber.trim(),
        bankName: bankName?.trim() || null,
        iban: iban?.trim() || null,
        instructions: instructions?.trim() || null,
      },
    });
    return NextResponse.json({ account }, { status: 201 });
  }

  if (body.kind === "withdraw") {
    const { payoutAccountId, amountCents, reference, notes } = body;
    const amt = Math.round(Number(amountCents || 0));
    if (!payoutAccountId || amt <= 0) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "Valid payoutAccountId and amountCents required" }, { status: 400 });
    }
    const account = await prisma.platformPayoutAccount.findUnique({ where: { id: payoutAccountId } });
    if (!account) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Payout account not found" }, { status: 404 });
    }
    const payout = await prisma.platformPayout.create({
      data: {
        payoutAccountId: account.id,
        provider: account.provider,
        amountCents: amt,
        reference: reference?.trim() || `WD-${Date.now().toString(36).toUpperCase()}`,
        status: "completed",
        notes: notes?.trim() || null,
        createdById: check.admin.id,
      },
    });
    return NextResponse.json({ payout }, { status: 201 });
  }

  return NextResponse.json({ error: "INVALID_KIND" }, { status: 400 });
}

export async function PATCH(req: NextRequest) {
  const check = await requireSuper(req);
  if (!check.ok) return check.res;

  const body = await req.json();
  const { requestId, action } = body;
  if (!requestId || !["approve", "reject"].includes(action)) {
    return NextResponse.json({ error: "VALIDATION_ERROR", message: "requestId and action ('approve'|'reject') required" }, { status: 400 });
  }

  const reqRecord = await prisma.subscriptionPaymentRequest.findUnique({ where: { id: requestId } });
  if (!reqRecord) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  const nextStatus = action === "approve" ? "approved" : "rejected";
  const updated = await prisma.subscriptionPaymentRequest.update({
    where: { id: reqRecord.id },
    data: { status: nextStatus, reviewedById: check.admin.id, reviewedAt: new Date() },
  });

  if (action === "approve") {
    const now = new Date();
    const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    await prisma.subscription.updateMany({
      where: { organizationId: reqRecord.organizationId },
      data: {
        planId: reqRecord.planId,
        status: "active",
        currentPeriodStart: now,
        currentPeriodEnd: nextMonth,
      },
    });
    await prisma.organization.update({
      where: { id: reqRecord.organizationId },
      data: { status: "active" },
    });
  }

  return NextResponse.json({ request: updated });
}
