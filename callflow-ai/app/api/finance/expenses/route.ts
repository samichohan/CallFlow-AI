// app/api/finance/expenses/route.ts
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

  let categories = await prisma.expenseCategory.findMany({
    where: { organizationId: auth.organizationId, isActive: true },
    orderBy: { name: "asc" },
  });

  if (categories.length === 0) {
    await prisma.expenseCategory.createMany({
      data: [
        { organizationId: auth.organizationId, name: "Travel & Meals" },
        { organizationId: auth.organizationId, name: "Software & SaaS" },
        { organizationId: auth.organizationId, name: "Office Supplies" },
        { organizationId: auth.organizationId, name: "Marketing" },
      ],
      skipDuplicates: true,
    });
    categories = await prisma.expenseCategory.findMany({
      where: { organizationId: auth.organizationId, isActive: true },
      orderBy: { name: "asc" },
    });
  }

  const expenses = await prisma.expenseRecord.findMany({
    where: { organizationId: auth.organizationId },
    include: {
      category: { select: { id: true, name: true } },
      employee: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { expenseDate: "desc" },
    take: 100,
  });

  return NextResponse.json({ categories, expenses });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { categoryId, description, amountCents, expenseDate, currency = "USD", notes } = body;
    const amt = Math.round(Number(amountCents || 0));
    if (!categoryId || !description?.trim() || amt <= 0) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "categoryId, description, and positive amountCents required" }, { status: 400 });
    }

    const employeeId = await resolveFinanceActorEmployeeId(auth.organizationId, auth.tenant.userId, auth.admin.email, auth.admin.name);
    const expense = await prisma.expenseRecord.create({
      data: {
        organizationId: auth.organizationId,
        employeeId,
        categoryId,
        description: description.trim(),
        amountCents: amt,
        currency,
        expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
        status: "submitted",
        notes: notes || null,
      },
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to create expense" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;
  const { organizationId } = auth;

  try {
    const body = await req.json();
    const { expenseId, status } = body;
    if (!expenseId || !["approved", "rejected", "paid"].includes(status)) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "expenseId and valid status required" }, { status: 400 });
    }

    const existing = await prisma.expenseRecord.findFirst({ where: { id: expenseId, organizationId } });
    if (!existing) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Expense not found" }, { status: 404 });
    }

    const actorId = await resolveFinanceActorEmployeeId(organizationId, auth.tenant.userId, auth.admin.email, auth.admin.name);

    if (status === "paid" && existing.status !== "paid") {
      const accounts = await ensureDefaultChartOfAccounts(organizationId);
      const cashAccount = accounts.find((a) => a.accountCode === "1000" || a.category === "cash");
      const expAccount = accounts.find((a) => a.accountCode === "6000" || a.type === "expense");
      if (cashAccount && expAccount) {
        await createAndPostJournalEntry({
          organizationId,
          entryDate: new Date(),
          description: `Expense reimbursement: ${existing.description}`,
          reference: existing.id,
          createdById: actorId,
          lines: [
            { accountId: expAccount.id, description: existing.description, debitCents: existing.amountCents, creditCents: 0, currency: existing.currency },
            { accountId: cashAccount.id, description: `Paid expense ${existing.description}`, debitCents: 0, creditCents: existing.amountCents, currency: existing.currency },
          ],
          auditUserId: auth.tenant.userId,
        });
      }
    }

    const expense = await prisma.expenseRecord.update({
      where: { id: existing.id },
      data: {
        status,
        approvedById: status === "approved" || status === "paid" ? actorId : existing.approvedById,
        approvedAt: status === "approved" ? new Date() : existing.approvedAt,
        paidDate: status === "paid" ? new Date() : existing.paidDate,
      },
    });

    return NextResponse.json({ expense });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to update expense" }, { status: 500 });
  }
}
