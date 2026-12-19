// lib/finance.ts
// Enterprise Double-Entry Accounting Engine (Phase 5)
// Uses integer minor currency units (cents) and enforces Total Debits = Total Credits.

import { prisma } from "@/lib/prisma";
import { AppError, ErrorCode, ValidationError } from "@/lib/errors";

export interface JournalLineInput {
  accountId: string;
  description?: string | null;
  debitCents: number;
  creditCents: number;
  currency?: string;
}

export function getNormalBalance(accountType: string): "debit" | "credit" {
  return accountType === "asset" || accountType === "expense" ? "debit" : "credit";
}

const DEFAULT_ACCOUNTS = [
  { accountCode: "1000", name: "Cash & Bank", type: "asset", category: "cash" },
  { accountCode: "1100", name: "Accounts Receivable", type: "asset", category: "accounts_receivable" },
  { accountCode: "1200", name: "Prepaid & Other Assets", type: "asset", category: "current_asset" },
  { accountCode: "2000", name: "Accounts Payable", type: "liability", category: "accounts_payable" },
  { accountCode: "2100", name: "Sales Tax / VAT Payable", type: "liability", category: "tax_payable" },
  { accountCode: "3000", name: "Owner's Equity", type: "equity", category: "equity" },
  { accountCode: "4000", name: "Sales & Service Revenue", type: "revenue", category: "operating_revenue" },
  { accountCode: "5000", name: "Cost of Goods Sold", type: "expense", category: "cogs" },
  { accountCode: "6000", name: "Operating Expenses", type: "expense", category: "operating_expense" },
  { accountCode: "6100", name: "Payroll Expense", type: "expense", category: "payroll_expense" },
];

export async function ensureDefaultChartOfAccounts(organizationId: string) {
  const existingCount = await prisma.chartOfAccount.count({ where: { organizationId } });
  if (existingCount > 0) {
    return prisma.chartOfAccount.findMany({ where: { organizationId }, orderBy: { accountCode: "asc" } });
  }

  await prisma.chartOfAccount.createMany({
    data: DEFAULT_ACCOUNTS.map((a) => ({
      organizationId,
      accountCode: a.accountCode,
      name: a.name,
      type: a.type,
      category: a.category,
      isActive: true,
      openingBalanceCents: 0,
    })),
    skipDuplicates: true,
  });

  return prisma.chartOfAccount.findMany({ where: { organizationId }, orderBy: { accountCode: "asc" } });
}

export async function resolveFinanceActorEmployeeId(
  organizationId: string,
  userId?: string | null,
  email?: string | null,
  name?: string | null
): Promise<string> {
  if (userId) {
    const byUser = await prisma.employee.findFirst({
      where: { organizationId, userId },
      select: { id: true },
    });
    if (byUser) return byUser.id;
  }

  if (email) {
    const byEmail = await prisma.employee.findFirst({
      where: { organizationId, workEmail: email.toLowerCase() },
      select: { id: true },
    });
    if (byEmail) return byEmail.id;
  }

  const anyEmp = await prisma.employee.findFirst({
    where: { organizationId, isActive: true },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (anyEmp) return anyEmp.id;

  const fullName = (name || "Finance Admin").trim();
  const parts = fullName.split(/\s+/);
  const firstName = parts[0] || "Finance";
  const lastName = parts.slice(1).join(" ") || "Admin";
  const code = `EMP-FIN-${Date.now().toString(36).toUpperCase()}`;

  const created = await prisma.employee.create({
    data: {
      organizationId,
      employeeId: code,
      firstName,
      lastName,
      workEmail: (email || `finance-${Date.now()}@callflow.local`).toLowerCase(),
      hireDate: new Date(),
      employmentStatus: "active",
      isActive: true,
      ...(userId ? { userId } : {}),
    },
    select: { id: true },
  });

  return created.id;
}

export function validateJournalLines(lines: JournalLineInput[]): { totalDebitCents: number; totalCreditCents: number } {
  if (!Array.isArray(lines) || lines.length < 2) {
    throw new ValidationError("A journal entry requires at least 2 lines (debit and credit).");
  }

  let totalDebitCents = 0;
  let totalCreditCents = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const debit = Math.round(Number(line.debitCents || 0));
    const credit = Math.round(Number(line.creditCents || 0));

    if (!line.accountId) {
      throw new ValidationError(`Line ${i + 1}: accountId is required.`);
    }
    if (debit < 0 || credit < 0) {
      throw new ValidationError(`Line ${i + 1}: debit and credit amounts must be non-negative.`);
    }
    if (debit > 0 && credit > 0) {
      throw new ValidationError(`Line ${i + 1}: a single line cannot have both debit and credit.`);
    }
    if (debit === 0 && credit === 0) {
      throw new ValidationError(`Line ${i + 1}: either debit or credit must be greater than zero.`);
    }

    totalDebitCents += debit;
    totalCreditCents += credit;
  }

  if (totalDebitCents !== totalCreditCents) {
    throw new ValidationError(
      `Journal entry is unbalanced: Total Debits (${totalDebitCents}c) must equal Total Credits (${totalCreditCents}c).`
    );
  }

  return { totalDebitCents, totalCreditCents };
}

export async function assertPeriodOpen(organizationId: string, entryDate: Date): Promise<void> {
  const closedPeriod = await prisma.accountingPeriod.findFirst({
    where: {
      organizationId,
      status: "closed",
      startDate: { lte: entryDate },
      endDate: { gte: entryDate },
    },
  });
  if (closedPeriod) {
    throw new AppError(
      `Cannot post entry to closed accounting period "${closedPeriod.name}".`,
      { statusCode: 400, code: ErrorCode.INVALID_INPUT }
    );
  }
}

export async function createAndPostJournalEntry(params: {
  organizationId: string;
  entryDate: Date;
  description: string;
  reference?: string | null;
  createdById: string;
  lines: JournalLineInput[];
  postImmediately?: boolean;
  auditUserId?: string | null;
}) {
  const {
    organizationId,
    entryDate,
    description,
    reference,
    createdById,
    lines,
    postImmediately = true,
    auditUserId,
  } = params;

  const { totalDebitCents, totalCreditCents } = validateJournalLines(lines);

  if (postImmediately) {
    await assertPeriodOpen(organizationId, entryDate);
  }

  const accountIds = Array.from(new Set(lines.map((l) => l.accountId)));
  const accounts = await prisma.chartOfAccount.findMany({
    where: { organizationId, id: { in: accountIds } },
  });
  if (accounts.length !== accountIds.length) {
    throw new ValidationError("One or more accounts do not belong to this organization.");
  }

  const entryNumber = `JE-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

  return prisma.$transaction(async (tx) => {
    const entry = await tx.journalEntry.create({
      data: {
        organizationId,
        entryNumber,
        entryDate,
        description,
        reference: reference || null,
        status: postImmediately ? "posted" : "draft",
        totalDebitCents,
        totalCreditCents,
        createdById,
        postedById: postImmediately ? createdById : null,
        postedAt: postImmediately ? new Date() : null,
        lines: {
          create: lines.map((l) => ({
            organizationId,
            accountId: l.accountId,
            description: l.description || null,
            debitCents: Math.round(Number(l.debitCents || 0)),
            creditCents: Math.round(Number(l.creditCents || 0)),
            currency: l.currency || "USD",
          })),
        },
      },
      include: {
        lines: { include: { account: { select: { id: true, accountCode: true, name: true, type: true } } } },
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId,
        userId: auditUserId || null,
        action: postImmediately ? "finance.journal_entry.posted" : "finance.journal_entry.created",
        resource: "journal_entry",
        resourceId: entry.id,
        newData: { entryNumber, totalDebitCents, totalCreditCents, description },
      },
    });

    return entry;
  });
}

export async function reverseJournalEntry(params: {
  organizationId: string;
  journalEntryId: string;
  createdById: string;
  reason?: string;
  auditUserId?: string | null;
}) {
  const { organizationId, journalEntryId, createdById, reason, auditUserId } = params;

  const original = await prisma.journalEntry.findFirst({
    where: { id: journalEntryId, organizationId },
    include: { lines: { include: { account: true } } },
  });

  if (!original) {
    throw new AppError("Journal entry not found", { statusCode: 404, code: ErrorCode.NOT_FOUND });
  }
  if (original.status !== "posted") {
    throw new ValidationError("Only posted journal entries can be reversed.");
  }

  const now = new Date();
  await assertPeriodOpen(organizationId, now);

  const reversalNumber = `REV-${original.entryNumber}`;

  return prisma.$transaction(async (tx) => {
    const reversal = await tx.journalEntry.create({
      data: {
        organizationId,
        entryNumber: reversalNumber,
        entryDate: now,
        description: `Reversal of ${original.entryNumber}${reason ? `: ${reason}` : ""}`,
        reference: original.entryNumber,
        status: "posted",
        totalDebitCents: original.totalCreditCents,
        totalCreditCents: original.totalDebitCents,
        createdById,
        postedById: createdById,
        postedAt: now,
        lines: {
          create: original.lines.map((l) => ({
            organizationId,
            accountId: l.accountId,
            description: `Reversal: ${l.description || original.description}`,
            debitCents: l.creditCents,
            creditCents: l.debitCents,
            currency: l.currency,
          })),
        },
      },
      include: { lines: true },
    });

    await tx.journalEntry.update({
      where: { id: original.id },
      data: { status: "reversed" },
    });

    await tx.auditLog.create({
      data: {
        organizationId,
        userId: auditUserId || null,
        action: "finance.journal_entry.reversed",
        resource: "journal_entry",
        resourceId: original.id,
        newData: { originalNumber: original.entryNumber, reversalId: reversal.id, reason: reason || null },
      },
    });

    return reversal;
  });
}

export async function generateFinancialStatements(
  organizationId: string,
  startDate?: Date,
  endDate?: Date
) {
  const accounts = await ensureDefaultChartOfAccounts(organizationId);
  const postedLines = await prisma.journalEntryLine.findMany({
    where: {
      organizationId,
      journalEntry: {
        status: { in: ["posted", "reversed"] },
        ...(startDate || endDate
          ? {
              entryDate: {
                ...(startDate ? { gte: startDate } : {}),
                ...(endDate ? { lte: endDate } : {}),
              },
            }
          : {}),
      },
    },
    include: { account: true },
  });

  const ledgerByAccount = new Map<string, { debitCents: number; creditCents: number }>();
  for (const line of postedLines) {
    const cur = ledgerByAccount.get(line.accountId) || { debitCents: 0, creditCents: 0 };
    cur.debitCents += line.debitCents;
    cur.creditCents += line.creditCents;
    ledgerByAccount.set(line.accountId, cur);
  }

  let trialTotalDebitsCents = 0;
  let trialTotalCreditsCents = 0;

  const trialBalance = accounts.map((a) => {
    const totals = ledgerByAccount.get(a.id) || { debitCents: 0, creditCents: 0 };
    trialTotalDebitsCents += totals.debitCents;
    trialTotalCreditsCents += totals.creditCents;
    const normalBalance = getNormalBalance(a.type);
    const netBalanceCents =
      normalBalance === "debit"
        ? a.openingBalanceCents + totals.debitCents - totals.creditCents
        : a.openingBalanceCents + totals.creditCents - totals.debitCents;
    return {
      accountId: a.id,
      accountCode: a.accountCode,
      code: a.accountCode,
      name: a.name,
      type: a.type,
      category: a.category,
      normalBalance,
      debitCents: totals.debitCents,
      creditCents: totals.creditCents,
      netBalanceCents,
    };
  });

  const revenues = trialBalance.filter((a) => a.type === "revenue");
  const expenses = trialBalance.filter((a) => a.type === "expense");
  const assets = trialBalance.filter((a) => a.type === "asset");
  const liabilities = trialBalance.filter((a) => a.type === "liability");
  const equityAccounts = trialBalance.filter((a) => a.type === "equity");

  const totalRevenueCents = revenues.reduce((s, a) => s + a.netBalanceCents, 0);
  const totalExpenseCents = expenses.reduce((s, a) => s + a.netBalanceCents, 0);
  const netIncomeCents = totalRevenueCents - totalExpenseCents;

  const totalAssetsCents = assets.reduce((s, a) => s + a.netBalanceCents, 0);
  const totalLiabilitiesCents = liabilities.reduce((s, a) => s + a.netBalanceCents, 0);
  const totalEquityBaseCents = equityAccounts.reduce((s, a) => s + a.netBalanceCents, 0);
  const totalEquityCents = totalEquityBaseCents + netIncomeCents;

  const cashAccountIds = new Set(
    accounts.filter((a) => a.category === "cash" || a.accountCode === "1000").map((a) => a.id)
  );
  let cashInflowsCents = 0;
  let cashOutflowsCents = 0;
  for (const line of postedLines) {
    if (cashAccountIds.has(line.accountId)) {
      cashInflowsCents += line.debitCents;
      cashOutflowsCents += line.creditCents;
    }
  }

  return {
    trialBalance: {
      rows: trialBalance,
      totalDebitsCents: trialTotalDebitsCents,
      totalCreditsCents: trialTotalCreditsCents,
      isBalanced: trialTotalDebitsCents === trialTotalCreditsCents,
    },
    profitAndLoss: {
      revenues,
      expenses,
      totalRevenueCents,
      totalExpenseCents,
      netIncomeCents,
    },
    balanceSheet: {
      assets,
      liabilities,
      equityAccounts,
      totalAssetsCents,
      totalLiabilitiesCents,
      totalEquityCents,
      netIncomeCents,
      isBalanced: totalAssetsCents === totalLiabilitiesCents + totalEquityCents,
    },
    cashFlow: {
      cashInflowsCents,
      cashOutflowsCents,
      netCashFlowCents: cashInflowsCents - cashOutflowsCents,
    },
  };
}
