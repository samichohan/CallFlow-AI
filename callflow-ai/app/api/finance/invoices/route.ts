// app/api/finance/invoices/route.ts
// Accounts Receivable: Invoices, Payments, Credit Notes & Aging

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

  const invoices = await prisma.arInvoice.findMany({
    where: { organizationId: auth.organizationId },
    include: {
      lines: true,
      customer: { select: { id: true, fullName: true, email: true } },
    },
    orderBy: { issueDate: "desc" },
    take: 100,
  });

  const now = Date.now();
  const aging = { currentCents: 0, days1to30Cents: 0, days31to60Cents: 0, days61to90Cents: 0, days90PlusCents: 0 };
  for (const inv of invoices) {
    if (inv.amountDueCents <= 0 || inv.status === "voided" || inv.status === "cancelled") continue;
    const overdueDays = Math.floor((now - new Date(inv.dueDate).getTime()) / (1000 * 60 * 60 * 24));
    if (overdueDays <= 0) aging.currentCents += inv.amountDueCents;
    else if (overdueDays <= 30) aging.days1to30Cents += inv.amountDueCents;
    else if (overdueDays <= 60) aging.days31to60Cents += inv.amountDueCents;
    else if (overdueDays <= 90) aging.days61to90Cents += inv.amountDueCents;
    else aging.days90PlusCents += inv.amountDueCents;
  }

  return NextResponse.json({ invoices, aging });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;
  const { organizationId } = auth;

  try {
    const body = await req.json();
    const { customerId, issueDate, dueDate, lines, currency = "USD", notes, terms, postToGl = true } = body;

    if (!customerId || !Array.isArray(lines) || lines.length === 0) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "customerId and at least 1 line item required" }, { status: 400 });
    }

    const customer = await prisma.customer.findFirst({
      where: { id: customerId, organizationId },
    });
    if (!customer) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Customer not found in organization" }, { status: 404 });
    }

    const accounts = await ensureDefaultChartOfAccounts(organizationId);
    const arAccount = accounts.find((a) => a.accountCode === "1100" || a.category === "accounts_receivable");
    const revAccount = accounts.find((a) => a.accountCode === "4000" || a.type === "revenue");
    const taxAccount = accounts.find((a) => a.accountCode === "2100" || a.category === "tax_payable");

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
        description: String(l.description || "Service"),
        quantity: qty,
        unitPriceCents: unitCents,
        totalCents: lineSub + lineTax,
        accountId: l.accountId || revAccount?.id || null,
        taxRate: rate,
        taxCents: lineTax,
      };
    });

    const totalCents = subtotalCents + taxCents;
    const createdById = await resolveFinanceActorEmployeeId(organizationId, auth.tenant.userId, auth.admin.email, auth.admin.name);
    const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}`;

    let journalEntryId: string | null = null;
    if (postToGl && arAccount && revAccount && totalCents > 0) {
      const jeLines: Array<{ accountId: string; description: string; debitCents: number; creditCents: number; currency: string }> = [
        { accountId: arAccount.id, description: `AR for ${invoiceNumber}`, debitCents: totalCents, creditCents: 0, currency },
        { accountId: revAccount.id, description: `Revenue for ${invoiceNumber}`, debitCents: 0, creditCents: subtotalCents, currency },
      ];
      if (taxCents > 0 && taxAccount) {
        jeLines.push({ accountId: taxAccount.id, description: `Tax for ${invoiceNumber}`, debitCents: 0, creditCents: taxCents, currency });
      } else if (taxCents > 0) {
        jeLines[1].creditCents += taxCents;
      }

      const je = await createAndPostJournalEntry({
        organizationId,
        entryDate: issueDate ? new Date(issueDate) : new Date(),
        description: `AR Invoice ${invoiceNumber} - ${customer.fullName}`,
        reference: invoiceNumber,
        createdById,
        lines: jeLines,
        auditUserId: auth.tenant.userId,
      });
      journalEntryId = je.id;
    }

    const invoice = await prisma.arInvoice.create({
      data: {
        organizationId,
        invoiceNumber,
        customerId: customer.id,
        customerName: customer.fullName,
        customerEmail: customer.email,
        issueDate: issueDate ? new Date(issueDate) : new Date(),
        dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        status: postToGl ? "sent" : "draft",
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

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to create invoice" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;
  const { organizationId } = auth;

  try {
    const body = await req.json();
    const { invoiceId, action, amountCents, paymentMethod = "bank_transfer", reference } = body;
    if (!invoiceId) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "invoiceId is required" }, { status: 400 });
    }

    const invoice = await prisma.arInvoice.findFirst({
      where: { id: invoiceId, organizationId },
    });
    if (!invoice) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Invoice not found" }, { status: 404 });
    }

    if (action === "record_payment") {
      const payCents = Math.round(Number(amountCents || 0));
      if (payCents <= 0 || payCents > invoice.amountDueCents) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Payment amount must be > 0 and <= amount due" },
          { status: 400 }
        );
      }

      const accounts = await ensureDefaultChartOfAccounts(organizationId);
      const cashAccount = accounts.find((a) => a.accountCode === "1000" || a.category === "cash");
      const arAccount = accounts.find((a) => a.accountCode === "1100" || a.category === "accounts_receivable");
      const createdById = await resolveFinanceActorEmployeeId(organizationId, auth.tenant.userId, auth.admin.email, auth.admin.name);

      let jeId: string | null = null;
      if (cashAccount && arAccount) {
        const je = await createAndPostJournalEntry({
          organizationId,
          entryDate: new Date(),
          description: `Payment received for ${invoice.invoiceNumber}`,
          reference: reference || invoice.invoiceNumber,
          createdById,
          lines: [
            { accountId: cashAccount.id, description: `Cash receipt ${invoice.invoiceNumber}`, debitCents: payCents, creditCents: 0, currency: invoice.currency },
            { accountId: arAccount.id, description: `Clear AR ${invoice.invoiceNumber}`, debitCents: 0, creditCents: payCents, currency: invoice.currency },
          ],
          auditUserId: auth.tenant.userId,
        });
        jeId = je.id;
      }

      const newPaid = invoice.amountPaidCents + payCents;
      const newDue = invoice.amountDueCents - payCents;
      const newStatus = newDue === 0 ? "paid" : "partially_paid";

      const paymentNumber = `PAY-${Date.now().toString(36).toUpperCase()}`;
      const [updatedInvoice, payment] = await prisma.$transaction([
        prisma.arInvoice.update({
          where: { id: invoice.id },
          data: { amountPaidCents: newPaid, amountDueCents: newDue, status: newStatus },
        }),
        prisma.financePayment.create({
          data: {
            organizationId,
            paymentNumber,
            paymentDate: new Date(),
            paymentType: "received",
            paymentMethod,
            amountCents: payCents,
            currency: invoice.currency,
            reference: reference || null,
            status: "posted",
            createdById,
            arInvoiceId: invoice.id,
            journalEntryId: jeId,
          },
        }),
      ]);

      return NextResponse.json({ invoice: updatedInvoice, payment });
    }

    return NextResponse.json({ error: "INVALID_ACTION", message: "Unsupported action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to update invoice" }, { status: 500 });
  }
}
