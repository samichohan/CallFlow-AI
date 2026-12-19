// src/test/workflow-and-hcm-features.test.ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import { evaluateCondition, executeStepWithRetry, withTimeout, runWorkflowSteps } from "@/lib/workflow-engine";
import { parseResumeSignals, generatePayslipPdfBytes } from "@/lib/hcm-docs";
import { processDocument, chunkText } from "@/lib/document-processor";
import { checkModuleAccess } from "@/lib/entitlements";

describe("Phase 3 Workflow Engine Primitives", () => {
  it("evaluates equals, greater_than, contains, and exists conditions", () => {
    const ctx = { score: 85, status: "qualified", email: "lead@acme.com" };
    expect(evaluateCondition(ctx, { field: "status", operator: "equals", value: "qualified" })).toBe(true);
    expect(evaluateCondition(ctx, { field: "score", operator: "greater_than", value: 70 })).toBe(true);
    expect(evaluateCondition(ctx, { field: "email", operator: "contains", value: "@acme.com" })).toBe(true);
    expect(evaluateCondition(ctx, { field: "email", operator: "exists" })).toBe(true);
    expect(evaluateCondition(ctx, { field: "missing", operator: "exists" })).toBe(false);
  });

  it("retries failing step according to retryPolicy and tracks retry count", async () => {
    let calls = 0;
    const { result, retriesUsed } = await executeStepWithRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw new Error("Transient failure");
        return { ok: true };
      },
      { maxRetries: 3, backoffMs: 1 }
    );
    expect(result.ok).toBe(true);
    expect(retriesUsed).toBe(2);
  });

  it("enforces step timeoutMs", async () => {
    await expect(
      withTimeout(new Promise((resolve) => setTimeout(() => resolve("done"), 100)), 10)
    ).rejects.toThrow("Step timed out after 10ms");
  });
});

describe("Phase 4 ATS Resume Parsing & Payslip PDF", () => {
  it("extracts assistive contact, experience, and keyword signals from resume text", () => {
    const signals = parseResumeSignals(
      "Jane Doe | jane@example.com | +1 202-555-0199 | 5 years of experience in TypeScript, React, Next.js and PostgreSQL."
    );
    expect(signals.extractedEmail).toBe("jane@example.com");
    expect(signals.estimatedYearsExperience).toBe(5);
    expect(signals.matchedKeywords).toContain("typescript");
    expect(signals.matchedKeywords).toContain("postgresql");
  });

  it("generates valid PDF bytes for a payslip", async () => {
    const bytes = await generatePayslipPdfBytes({
      payPeriod: "December 2026",
      currency: "USD",
      grossSalaryCents: 400000,
      totalDeductionsCents: 40000,
      netSalaryCents: 360000,
      generatedAt: new Date("2026-12-31T00:00:00.000Z"),
      organizationName: "CallFlow Demo Org",
      employeeName: "Amina Khan",
      employeeCode: "EMP-9001",
      basicSalaryCents: 350000,
      allowancesCents: 50000,
      taxDeductionCents: 40000,
      otherDeductionsCents: 0,
    });
    const header = Buffer.from(bytes.slice(0, 5)).toString("utf8");
    expect(header).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(500);
  });

  it("processes plain text documents and generates overlapping chunks", async () => {
    const longText = Array.from({ length: 40 }, (_, i) => `Sentence number ${i + 1} about CallFlow AI enterprise operations.`).join(" ");
    const processed = await processDocument(Buffer.from(longText, "utf8"), "text/plain", "notes.txt");
    expect(processed.wordCount).toBeGreaterThan(200);
    expect(processed.chunks.length).toBeGreaterThan(1);

    const chunks = chunkText(longText, 500, 100);
    expect(chunks.length).toBeGreaterThan(2);
  });
});

describe("Workflow Execution & Module Entitlement Integration", () => {
  const prisma = new PrismaClient();
  const WF_ORG = "org_wf_entitlement_test";
  let workflowId: string;
  let runId: string;

  beforeAll(async () => {
    await prisma.organization.upsert({
      where: { id: WF_ORG },
      update: {},
      create: { id: WF_ORG, name: "WF Entitlement Test Org", slug: "org-wf-entitlement-test", status: "active" },
    });
  });

  afterAll(async () => {
    await prisma.workflowStepRun.deleteMany({ where: { workflowRun: { organizationId: WF_ORG } } });
    await prisma.workflowRun.deleteMany({ where: { organizationId: WF_ORG } });
    await prisma.workflowStep.deleteMany({ where: { workflow: { organizationId: WF_ORG } } });
    await prisma.workflow.deleteMany({ where: { organizationId: WF_ORG } });
    await prisma.organization.delete({ where: { id: WF_ORG } });
    await prisma.$disconnect();
  });

  it("denies module access when organization has no active subscription", async () => {
    const res = await checkModuleAccess(WF_ORG, "hcm");
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("No active subscription");
  });

  it("pauses workflow execution at approval step and records step runs", async () => {
    const wf = await prisma.workflow.create({
      data: {
        organizationId: WF_ORG,
        name: "Approval Test Workflow",
        triggerType: "manual",
        triggerConfig: {},
        steps: {
          create: [
            { order: 1, type: "condition", name: "Check Score", config: { field: "score", operator: "greater_than", value: 50 } },
            { order: 2, type: "approval", name: "Manager Approval", config: {} },
          ],
        },
      },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    workflowId = wf.id;

    const run = await prisma.workflowRun.create({
      data: {
        workflowId,
        organizationId: WF_ORG,
        status: "running",
        input: { score: 80 },
        startedAt: new Date(),
      },
    });
    runId = run.id;

    await runWorkflowSteps(runId, wf.steps, { score: 80 }, WF_ORG, 0);

    const updatedRun = await prisma.workflowRun.findUnique({
      where: { id: runId },
      include: { stepRuns: { orderBy: { createdAt: "asc" } } },
    });

    expect(updatedRun?.status).toBe("paused");
    expect(updatedRun?.currentStep).toBe(2);
    expect(updatedRun?.stepRuns.length).toBe(2);
    expect(updatedRun?.stepRuns[0].status).toBe("completed");
    expect(updatedRun?.stepRuns[1].status).toBe("waiting_approval");
  });
});
