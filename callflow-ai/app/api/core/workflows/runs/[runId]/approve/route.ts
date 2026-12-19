// app/api/core/workflows/runs/[runId]/approve/route.ts
// Approve or reject a paused workflow run waiting on an approval step

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { runWorkflowSteps } from "@/lib/workflow-engine";
import { serializeError, isAppError, getStatusCode, ForbiddenError, NotFoundError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const approveSchema = z.object({
  approved: z.boolean(),
  comment: z.string().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  try {
    const admin = await requireAdmin();
    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const entitlement = await enforceModuleAccess(tenantContext, "automation");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Automation module not entitled");
    }

    const { runId } = await params;
    const body = await req.json();
    const validation = approveSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const run = await prisma.workflowRun.findFirst({
      where: { id: runId, organizationId: tenantContext.organizationId },
      include: {
        workflow: { include: { steps: { orderBy: { order: "asc" } } } },
        stepRuns: true,
      },
    });
    if (!run) throw new NotFoundError("WorkflowRun", runId);

    if (run.status !== "paused") {
      return NextResponse.json({ error: "INVALID_STATE", message: "Workflow run is not paused for approval" }, { status: 400 });
    }

    const waitingStepRun = run.stepRuns.find((sr) => sr.status === "waiting_approval");
    if (!waitingStepRun) {
      return NextResponse.json({ error: "INVALID_STATE", message: "No step is waiting for approval" }, { status: 400 });
    }

    if (!validation.data.approved) {
      await prisma.workflowStepRun.update({
        where: { id: waitingStepRun.id },
        data: { status: "failed", error: validation.data.comment || "Rejected by reviewer", completedAt: new Date() },
      });
      const cancelled = await prisma.workflowRun.update({
        where: { id: run.id },
        data: { status: "cancelled", error: validation.data.comment || "Rejected at approval step", completedAt: new Date() },
      });
      return NextResponse.json({ run: cancelled });
    }

    await prisma.workflowStepRun.update({
      where: { id: waitingStepRun.id },
      data: {
        status: "completed",
        output: { approved: true, approvedBy: admin.email, comment: validation.data.comment || null },
        completedAt: new Date(),
      },
    });

    await prisma.workflowRun.update({
      where: { id: run.id },
      data: { status: "running" },
    });

    const steps = run.workflow.steps;
    const approvedIdx = steps.findIndex((s) => s.id === waitingStepRun.stepId);
    const resumeIndex = approvedIdx >= 0 ? approvedIdx + 1 : run.currentStep;
    const resumeContext = {
      ...((run.output as Record<string, any>) || (run.input as Record<string, any>) || {}),
      approved: true,
    };

    runWorkflowSteps(run.id, steps, resumeContext, tenantContext.organizationId, resumeIndex).catch((err) =>
      console.error("Workflow resume failed:", err)
    );

    return NextResponse.json({ success: true, status: "running" });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to process approval" }, { status: 500 });
  }
}
