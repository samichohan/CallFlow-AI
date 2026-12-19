// app/api/finance/bills/route.ts
// Accounts Payable: Vendor Bills, Payments & Aging

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeFinance } from "@/lib/finance-auth";
import {
  createAndPostJournalEntry,
  ensureDefaultChartOfAccounts,
  resolveFinanceActorEmployeeId,
} from "@/lib/finance";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  const bills = await prisma.apBill.findMany({
    where: { organizationId: auth.organizationId },
    include: { lines: true },
    orderBy: { issueDate: "desc" },
    take: 100,
  });

  const now = Date.now();
  const aging = { currentCents: 0, days1to30Cents: 0, days31to60Cents: 0, days61to90Cents: 0, days90PlusCents: 0 };
  for (const bill of bills) {
    if (bill.amountDueCents <= 0 || bill.status === "voided" || bill.status === "cancelled") continue;
    const overdueDays = Math.floor((now - new Date(bill.dueDate).getTime()) / (1000 * 60 * 60 * 24));
    if (overdueDays <= 0) aging.currentCents += bill.amountDueCents;
    else if (overdueDays <= 30) aging.days1to30Cents += bill.amountDueCents;
    else if (overdueDays <= 60) aging.days31to60Cents += bill.amountDueCents;
    else if (overdueDays <= 90) aging.days61to90Cents += bill.amountDueCents;
    else aging.days90PlusCents += bill.amountDueCents;
  }

  return NextResponse.json({ bills, aging });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;
  const { organizationId } = auth;

  try {
    const body = await req.json();
    const { vendorName, vendorEmail, vendorId, issueDate, dueDate, lines, currency = "USD", notes, terms } = body;
    if (!vendorName?.trim() || !Array.isArray(lines) || lines.length === 0) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "vendorName and at least 1 line item required" }, { status: 400 });
    }

    const accounts = await ensureDefaultChartOfAccounts(organizationId);
    const apAccount = accounts.find((a) => a.accountCode === "2000" || a.category === "accounts_payable");
    const expAccount = accounts.find((a) => a.accountCode === "6000" || a.type === "expense");

    let subtotalCents = 0;
    let taxCents = 0;
    const computedLines = lines.map((l: any) => {
      const qty = Math.max(1, Math.round(Number(l.quantity || 1)));
      const unitCents = Math.max(0, Math.round(Number(l.unitPriceCents || 0)));
      const lineSub = qty * unitCents;
      const rate = Math.max(0, Number(l.taxRate || 0));
      const lineTax = Math.round((lineSub * rate) / 100);
      subtotalCents += lineSub;
      taxCents += lineTax;
      return {
        organizationId,
        description: String(l.description || "Expense"),
        quantity: qty,
        unitPriceCents: unitCents,
        totalCents: lineSub + lineTax,
        accountId: l.accountId || expAccount?.id || null,
        taxRate: rate,
        taxCents: lineTax,
      };
    });

    const totalCents = subtotalCents + taxCents;
    const createdById = await resolveFinanceActorEmployeeId(organizationId, auth.tenant.userId, auth.admin.email, auth.admin.name);
    const billNumber = `BILL-${Date.now().toString(36).toUpperCase()}`;

    let journalEntryId: string | null = null;
    if (apAccount && expAccount && totalCents > 0) {
      const je = await createAndPostJournalEntry({
        organizationId,
        entryDate: issueDate ? new Date(issueDate) : new Date(),
        description: `AP Bill ${billNumber} - ${vendorName.trim()}`,
        reference: billNumber,
        createdById,
        lines: [
          { accountId: expAccount.id, description: `Expense ${billNumber}`, debitCents: totalCents, creditCents: 0, currency },
          { accountId: apAccount.id, description: `AP ${billNumber}`, debitCents: 0, creditCents: totalCents, currency },
        ],
        auditUserId: auth.tenant.userId,
      });
      journalEntryId = je.id;
    }

    const bill = await prisma.apBill.create({
      data: {
        organizationId,
        billNumber,
        vendorName: vendorName.trim(),
        vendorEmail: vendorEmail || null,
        vendorId: vendorId || null,
        issueDate: issueDate ? new Date(issueDate) : new Date(),
        dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        status: "sent",
        subtotalCents,
        taxCents,
        totalCents,
        amountPaidCents: 0,
        amountDueCents: totalCents,
        currency,
        notes: notes || null,
        terms: terms || "Net 30",
        createdById,
        journalEntryId,
        lines: { create: computedLines },
      },
      include: { lines: true },
    });

    return NextResponse.json({ bill }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to create bill" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;
  const { organizationId } = auth;

  try {
    const body = await req.json();
    const { billId, action, amountCents, paymentMethod = "bank_transfer", reference } = body;
    const bill = await prisma.apBill.findFirst({ where: { id: billId, organizationId } });
    if (!bill) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Bill not found" }, { status: 404 });
    }

    if (action === "record_payment") {
      const payCents = Math.round(Number(amountCents || 0));
      if (payCents <= 0 || payCents > bill.amountDueCents) {
        return NextResponse.json({ error: "VALIDATION_ERROR", message: "Invalid payment amount" }, { status: 400 });
      }

      const accounts = await ensureDefaultChartOfAccounts(organizationId);
      const cashAccount = accounts.find((a) => a.accountCode === "1000" || a.category === "cash");
      const apAccount = accounts.find((a) => a.accountCode === "2000" || a.category === "accounts_payable");
      const createdById = await resolveFinanceActorEmployeeId(organizationId, auth.tenant.userId, auth.admin.email, auth.admin.name);

      let jeId: string | null = null;
      if (cashAccount && apAccount) {
        const je = await createAndPostJournalEntry({
          organizationId,
          entryDate: new Date(),
          description: `Vendor payment for ${bill.billNumber}`,
          reference: reference || bill.billNumber,
          createdById,
          lines: [
            { accountId: apAccount.id, description: `Clear AP ${bill.billNumber}`, debitCents: payCents, creditCents: 0, currency: bill.currency },
            { accountId: cashAccount.id, description: `Cash paid ${bill.billNumber}`, debitCents: 0, creditCents: payCents, currency: bill.currency },
          ],
          auditUserId: auth.tenant.userId,
        });
        jeId = je.id;
      }

      const newPaid = bill.amountPaidCents + payCents;
      const newDue = bill.amountDueCents - payCents;
      const newStatus = newDue === 0 ? "paid" : "partially_paid";
      const paymentNumber = `PAY-${Date.now().toString(36).toUpperCase()}`;

      const [updatedBill, payment] = await prisma.$transaction([
        prisma.apBill.update({
          where: { id: bill.id },
          data: { amountPaidCents: newPaid, amountDueCents: newDue, status: newStatus },
        }),
        prisma.financePayment.create({
          data: {
            organizationId,
            paymentNumber,
            paymentDate: new Date(),
            paymentType: "paid",
            paymentMethod,
            amountCents: payCents,
            currency: bill.currency,
            reference: reference || null,
            status: "posted",
            createdById,
            apBillId: bill.id,
            journalEntryId: jeId,
          },
        }),
      ]);

      return NextResponse.json({ bill: updatedBill, payment });
    }

    return NextResponse.json({ error: "INVALID_ACTION", message: "Unsupported action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to update bill" }, { status: 500 });
  }
}
