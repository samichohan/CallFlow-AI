// app/api/core/workflows/[id]/execute/route.ts
// Workflow execution trigger & run history (tenant-scoped)

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { runWorkflowSteps } from "@/lib/workflow-engine";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, ForbiddenError, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const executeWorkflowSchema = z.object({
  input: z.record(z.string(), z.any()).default({}),
});

/**
 * GET /api/core/workflows/[id]/execute
 * Get execution history and step runs for a workflow
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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

    const { id } = await params;
    const workflow = await prisma.workflow.findFirst({
      where: { id, organizationId: tenantContext.organizationId },
      select: { id: true, name: true },
    });
    if (!workflow) throw new NotFoundError("Workflow", id);

    const runs = await prisma.workflowRun.findMany({
      where: { workflowId: id, organizationId: tenantContext.organizationId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        stepRuns: {
          orderBy: { createdAt: "asc" },
          include: { step: { select: { id: true, name: true, type: true, order: true } } },
        },
      },
    });

    return NextResponse.json({ runs });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch workflow runs" }, { status: 500 });
  }
}

/**
 * POST /api/core/workflows/[id]/execute
 * Execute a workflow
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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

    const { id } = await params;
    const body = await req.json();
    const validation = executeWorkflowSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const workflow = await prisma.workflow.findFirst({
      where: { id, organizationId: tenantContext.organizationId },
      include: {
        steps: { orderBy: { order: "asc" } },
        agent: { include: { model: true } },
      },
    });

    if (!workflow) throw new NotFoundError("Workflow", id);
    if (!workflow.isActive) {
      return NextResponse.json({ error: "WORKFLOW_INACTIVE", message: "Workflow is not active" }, { status: 400 });
    }

    const run = await prisma.workflowRun.create({
      data: {
        workflowId: workflow.id,
        organizationId: tenantContext.organizationId,
        status: "running",
        input: validation.data.input as any,
        startedAt: new Date(),
      },
    });

    runWorkflowSteps(run.id, workflow.steps, validation.data.input, tenantContext.organizationId, 0).catch((err) =>
      console.error("Workflow execution failed:", err)
    );

    return NextResponse.json({ run }, { status: 201 });
  } catch (error: any) {
    console.error("Execute workflow error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to execute workflow" }, { status: 500 });
  }
}
