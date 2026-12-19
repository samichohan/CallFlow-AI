// app/api/core/workflows/[id]/steps/route.ts
// Workflow steps management

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const createStepSchema = z.object({
  order: z.number().int().min(1),
  type: z.enum(["tool", "condition", "approval", "delay", "agent", "transform"]),
  name: z.string().min(1, "Step name is required"),
  config: z.record(z.string(), z.any()),
  retryPolicy: z.record(z.string(), z.any()).optional(),
  timeoutMs: z.number().int().positive().optional(),
});

const updateStepSchema = z.object({
  order: z.number().int().min(1).optional(),
  type: z.enum(["tool", "condition", "approval", "delay", "agent", "transform"]).optional(),
  name: z.string().min(1).optional(),
  config: z.record(z.string(), z.any()).optional(),
  retryPolicy: z.record(z.string(), z.any()).optional(),
  timeoutMs: z.number().int().positive().optional(),
});

/**
 * GET /api/core/workflows/[id]/steps
 * List workflow steps
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await (await import("@/lib/tenant")).resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const { id } = await params;

    const workflow = await prisma.workflow.findUnique({
      where: { id, organizationId: tenantContext.organizationId },
    });
    if (!workflow) {
      throw new NotFoundError("Workflow", id);
    }

    const steps = await prisma.workflowStep.findMany({
      where: { workflowId: id },
      orderBy: { order: "asc" },
    });

    return NextResponse.json({ steps });
  } catch (error: any) {
    console.error("Get workflow steps error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch workflow steps" }, { status: 500 });
  }
}

/**
 * POST /api/core/workflows/[id]/steps
 * Create a new workflow step
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const tenantContext = await (await import("@/lib/tenant")).resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const validation = createStepSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const workflow = await prisma.workflow.findUnique({
      where: { id, organizationId: tenantContext.organizationId },
    });
    if (!workflow) {
      throw new NotFoundError("Workflow", id);
    }

    const { order, type, name, config, retryPolicy, timeoutMs } = validation.data;

    const maxOrder = await prisma.workflowStep.aggregate({
      where: { workflowId: id },
      _max: { order: true },
    });

    const step = await prisma.workflowStep.create({
      data: {
        workflowId: id,
        order: order || (maxOrder._max.order || 0) + 1,
        type,
        name,
        config: config as any,
        retryPolicy: retryPolicy as any,
        timeoutMs,
      },
    });

    return NextResponse.json({ step }, { status: 201 });
  } catch (error: any) {
    console.error("Create workflow step error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create workflow step" }, { status: 500 });
  }
}
