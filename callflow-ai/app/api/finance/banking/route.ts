// app/api/finance/banking/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeFinance } from "@/lib/finance-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  const [accounts, transactions] = await Promise.all([
    prisma.bankAccount.findMany({
      where: { organizationId: auth.organizationId, isActive: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.bankTransaction.findMany({
      where: { organizationId: auth.organizationId },
      include: { bankAccount: { select: { id: true, name: true, currency: true } } },
      orderBy: { transactionDate: "desc" },
      take: 100,
    }),
  ]);

  return NextResponse.json({ accounts, transactions });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;
  const { organizationId } = auth;

  try {
    const body = await req.json();
    if (body.kind === "transaction") {
      const { bankAccountId, description, amountCents, type, reference, transactionDate } = body;
      const amt = Math.round(Number(amountCents || 0));
      if (!bankAccountId || !description?.trim() || amt === 0 || !["deposit", "withdrawal", "transfer"].includes(type)) {
        return NextResponse.json({ error: "VALIDATION_ERROR", message: "Invalid bank transaction payload" }, { status: 400 });
      }
      const bankAccount = await prisma.bankAccount.findFirst({ where: { id: bankAccountId, organizationId } });
      if (!bankAccount) {
        return NextResponse.json({ error: "NOT_FOUND", message: "Bank account not found" }, { status: 404 });
      }
      const signedAmount = type === "withdrawal" ? -Math.abs(amt) : type === "deposit" ? Math.abs(amt) : amt;

      const [transaction, updatedAccount] = await prisma.$transaction([
        prisma.bankTransaction.create({
          data: {
            organizationId,
            bankAccountId,
            transactionDate: transactionDate ? new Date(transactionDate) : new Date(),
            description: description.trim(),
            amountCents: signedAmount,
            type,
            reference: reference || null,
          },
        }),
        prisma.bankAccount.update({
          where: { id: bankAccountId },
          data: { currentBalanceCents: { increment: signedAmount } },
        }),
      ]);

      return NextResponse.json({ transaction, account: updatedAccount }, { status: 201 });
    }

    const { name, bankName, accountNumberLast4, currency = "USD", accountType = "checking", openingBalanceCents = 0 } = body;
    if (!name?.trim()) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "Bank account name is required" }, { status: 400 });
    }
    const openCents = Math.round(Number(openingBalanceCents || 0));
    const account = await prisma.bankAccount.create({
      data: {
        organizationId,
        name: name.trim(),
        bankName: bankName || null,
        accountNumberLast4: accountNumberLast4 || null,
        currency,
        accountType,
        openingBalanceCents: openCents,
        currentBalanceCents: openCents,
      },
    });
    return NextResponse.json({ account }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Banking operation failed" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { transactionId, reconciled } = body;
    const tx = await prisma.bankTransaction.findFirst({
      where: { id: transactionId, organizationId: auth.organizationId },
    });
    if (!tx) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Transaction not found" }, { status: 404 });
    }
    const updated = await prisma.bankTransaction.update({
      where: { id: tx.id },
      data: { reconciled: Boolean(reconciled), reconciledAt: reconciled ? new Date() : null },
    });
    return NextResponse.json({ transaction: updated });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to reconcile" }, { status: 500 });
  }
}
