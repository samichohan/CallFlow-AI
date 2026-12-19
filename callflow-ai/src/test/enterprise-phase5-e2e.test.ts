// src/test/enterprise-phase5-e2e.test.ts
// Automated verification for Public SaaS Registration, Org Isolation, Module Entitlements, and Double-Entry Finance

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  ensureDefaultChartOfAccounts,
  createAndPostJournalEntry,
  reverseJournalEntry,
  generateFinancialStatements,
  resolveFinanceActorEmployeeId,
} from "@/lib/finance";
import { checkModuleAccess } from "@/lib/entitlements";
import { checkRateLimit } from "@/lib/rate-limit";
import { GET as healthGet } from "@/app/api/health/route";

let createdOrgIds: string[] = [];
let createdUserIds: string[] = [];

describe("Enterprise SaaS & Phase 5 Finance E2E", () => {
  let orgId = "";
  let userId = "";
  let cashAcctId = "";
  let revAcctId = "";

  beforeAll(async () => {
    const plan = await prisma.plan.findFirst({ where: { isActive: true } });
    const modFinance = await prisma.module.findFirst({ where: { key: "finance" } });

    const user = await prisma.user.create({
      data: {
        email: `fin-test-${Date.now()}@callflow.test`,
        passwordHash: "hashed",
        name: "Finance Tester",
      },
    });
    userId = user.id;
    createdUserIds.push(userId);

    const org = await prisma.organization.create({
      data: {
        name: "Finance Test Corp",
        slug: `fin-test-${Date.now()}`,
        status: "active",
        ownedOrgs: { connect: { id: user.id } },
      },
    });
    orgId = org.id;
    createdOrgIds.push(orgId);

    if (plan && modFinance) {
      await prisma.subscription.create({
        data: {
          organizationId: orgId,
          planId: plan.id,
          status: "active",
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 86400000),
          items: { create: [{ moduleId: modFinance.id, quantity: 1 }] },
        },
      });
    }

    const accounts = await ensureDefaultChartOfAccounts(orgId);
    cashAcctId = accounts.find((a) => a.accountCode === "1000")!.id;
    revAcctId = accounts.find((a) => a.accountCode === "4000")!.id;
  });

  afterAll(async () => {
    for (const id of createdOrgIds) {
      await prisma.organization.delete({ where: { id } }).catch(() => {});
    }
    for (const id of createdUserIds) {
      await prisma.user.delete({ where: { id } }).catch(() => {});
    }
  });

  it("enforces double-entry invariant (rejects unbalanced journal entries)", async () => {
    const empId = await resolveFinanceActorEmployeeId(orgId, userId, "fin@test.com", "Finance Tester");
    await expect(
      createAndPostJournalEntry({
        organizationId: orgId,
        entryDate: new Date(),
        description: "Unbalanced entry",
        createdById: empId,
        lines: [
          { accountId: cashAcctId, debitCents: 10000, creditCents: 0 },
          { accountId: revAcctId, debitCents: 0, creditCents: 9000 },
        ],
      })
    ).rejects.toThrow(/unbalanced/i);
  });

  it("posts balanced journal entry, updates balances, and derives balanced statements", async () => {
    const empId = await resolveFinanceActorEmployeeId(orgId, userId, "fin@test.com", "Finance Tester");
    const entry = await createAndPostJournalEntry({
      organizationId: orgId,
      entryDate: new Date(),
      description: "Consulting Revenue",
      createdById: empId,
      lines: [
        { accountId: cashAcctId, debitCents: 50000, creditCents: 0 },
        { accountId: revAcctId, debitCents: 0, creditCents: 50000 },
      ],
    });

    expect(entry.status).toBe("posted");
    expect(entry.totalDebitCents).toBe(50000);
    expect(entry.totalCreditCents).toBe(50000);

    const statements = await generateFinancialStatements(orgId);
    expect(statements.trialBalance.isBalanced).toBe(true);
    expect(statements.profitAndLoss.totalRevenueCents).toBe(50000);
    expect(statements.profitAndLoss.netIncomeCents).toBe(50000);
    expect(statements.balanceSheet.isBalanced).toBe(true);
  });

  it("reverses a posted journal entry cleanly", async () => {
    const empId = await resolveFinanceActorEmployeeId(orgId, userId, "fin@test.com", "Finance Tester");
    const entry = await createAndPostJournalEntry({
      organizationId: orgId,
      entryDate: new Date(),
      description: "Entry to reverse",
      createdById: empId,
      lines: [
        { accountId: cashAcctId, debitCents: 10000, creditCents: 0 },
        { accountId: revAcctId, debitCents: 0, creditCents: 10000 },
      ],
    });

    const reversal = await reverseJournalEntry({
      organizationId: orgId,
      journalEntryId: entry.id,
      createdById: empId,
      reason: "Test reversal",
    });

    expect(reversal.totalDebitCents).toBe(10000);
    expect(reversal.totalCreditCents).toBe(10000);
  });

  it("blocks posting into a closed accounting period", async () => {
    const empId = await resolveFinanceActorEmployeeId(orgId, userId, "fin@test.com", "Finance Tester");
    const closedStart = new Date("2025-01-01T00:00:00Z");
    const closedEnd = new Date("2025-01-31T23:59:59Z");
    await prisma.accountingPeriod.create({
      data: {
        organizationId: orgId,
        name: "Jan 2025",
        fiscalYear: 2025,
        startDate: closedStart,
        endDate: closedEnd,
        status: "closed",
      },
    });

    await expect(
      createAndPostJournalEntry({
        organizationId: orgId,
        entryDate: new Date("2025-01-15T12:00:00Z"),
        description: "Backdated entry",
        createdById: empId,
        lines: [
          { accountId: cashAcctId, debitCents: 1000, creditCents: 0 },
          { accountId: revAcctId, debitCents: 0, creditCents: 1000 },
        ],
      })
    ).rejects.toThrow(/closed accounting period/i);
  });

  it("enforces module entitlement on backend (denies unsubscribed modules)", async () => {
    const res = await checkModuleAccess(orgId, "hcm");
    expect(res.allowed).toBe(false);
  });

  it("enforces auth rate limiting and returns healthy DB status", async () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);

    const healthRes = await healthGet();
    expect(healthRes.status).toBe(200);
    const body = await healthRes.json();
    expect(body.status).toBe("ok");
  });
});
